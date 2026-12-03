param(
    [string]$DbHost = 'localhost',
    [int]$Port = 5432,
    [ValidatePattern('^[A-Za-z_][A-Za-z0-9_]{0,62}$')][string]$Database = 'self_storage',
    [string]$Username = 'app_user',
    [string]$Password = 'CHANGE_ME',
    [switch]$StartDocker,
    [switch]$InitializeDatabase,
    [string]$ContainerName = 'selfstorage-pg'
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$connectionString = "Host=$DbHost;Port=$Port;Database=$Database;Username=$Username;Password=$Password"

# Runs a native command, hides its stderr and returns its stdout. Check $LASTEXITCODE afterwards.
function Invoke-Native {
    param([string]$File, [string[]]$Arguments)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & $File @Arguments 2>$null } finally { $ErrorActionPreference = $previous }
}

if ($StartDocker) {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'docker was not found on PATH. Install Docker Desktop or run without -StartDocker.' }
    [void](Invoke-Native docker @('info'))
    if ($LASTEXITCODE -ne 0) { throw 'The docker daemon is not responding. Start Docker Desktop and try again.' }

    $state = Invoke-Native docker @('ps', '-a', '--filter', "name=^/$ContainerName`$", '--format', '{{.State}}')
    if ($LASTEXITCODE -ne 0) { throw 'docker ps failed.' }
    $state = ("$state").Trim()
    if ($state -eq '') {
        Write-Host "Creating container $ContainerName (postgres:16, port $Port)..."
        & docker run -d --name $ContainerName -p "${Port}:5432" -e "POSTGRES_USER=$Username" -e "POSTGRES_PASSWORD=$Password" -e "POSTGRES_DB=$Database" postgres:16
        if ($LASTEXITCODE -ne 0) { throw "docker run failed for container $ContainerName." }
    } elseif ($state -eq 'running') {
        Write-Host "Container $ContainerName is already running. Left unchanged."
    } else {
        Write-Host "Starting existing container $ContainerName (state: $state)..."
        & docker start $ContainerName
        if ($LASTEXITCODE -ne 0) { throw "docker start failed for container $ContainerName." }
    }

    Write-Host 'Waiting for PostgreSQL to accept connections...'
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        [void](Invoke-Native docker @('exec', $ContainerName, 'pg_isready', '-U', $Username, '-d', $Database))
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) { throw "PostgreSQL in container $ContainerName was not ready after 60 seconds. Check: docker logs $ContainerName" }
}

$configPath = Join-Path $repo 'backend/SelfStorageSystem/appsettings.json'
if (-not (Test-Path $configPath)) {
    $config = Get-Content (Join-Path $repo 'backend/SelfStorageSystem/appsettings.example.json') -Raw | ConvertFrom-Json
    $config.ConnectionStrings.DefaultConnection = $connectionString
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $bytes = New-Object byte[] 48
        $random.GetBytes($bytes)
        $config.JwtSettings.Secret = [Convert]::ToBase64String($bytes)
        $random.GetBytes($bytes)
        $config.PaymentSettings.SePay.ApiKey = [Convert]::ToBase64String($bytes)
    } finally { $random.Dispose() }
    $config | ConvertTo-Json -Depth 8 | Set-Content $configPath -Encoding utf8
    Write-Host "Created $configPath"
} else {
    # A file made by the old SQL Server script (branches main/dev) would make every EF command fail with an unclear error.
    $existing = Get-Content $configPath -Raw | ConvertFrom-Json
    $existingConnection = "$($existing.ConnectionStrings.DefaultConnection)"
    if ($existingConnection -notmatch '(?i)(^|;)\s*Host\s*=') {
        throw "$configPath has a non-PostgreSQL connection string (probably SQL Server, from the old setup script). Rename or delete that file, then run this script again to create a PostgreSQL one."
    }
    Write-Host "Kept existing $configPath. Its connection string is the one the API and migrations will use, not the -DbHost/-Port/-Database/-Username/-Password values."
}

if ($InitializeDatabase) {
    [void](Invoke-Native dotnet @('ef', '--version'))
    if ($LASTEXITCODE -ne 0) { throw 'dotnet ef is not available. Install it: dotnet tool install --global dotnet-ef --version 8.*' }

    if ($StartDocker) {
        $count = Invoke-Native docker @('exec', $ContainerName, 'psql', '-U', $Username, '-d', $Database, '-tAc', "select count(*) from information_schema.tables where table_name='__EFMigrationsHistory'")
        if ($LASTEXITCODE -ne 0) { throw "Could not query database $Database in container $ContainerName." }
        if ([int]("$count".Trim()) -gt 0) { throw "$Database already initialized, no database was changed. Run without -InitializeDatabase to keep it." }
    }

    Write-Host 'Applying EF Core migrations (schema and triggers)...'
    & dotnet ef database update --project (Join-Path $repo 'backend/SelfStorageSystem.Infrastructure') --startup-project (Join-Path $repo 'backend/SelfStorageSystem')
    if ($LASTEXITCODE -ne 0) { throw 'dotnet ef database update failed.' }

    Write-Host 'Seeding demo data...'
    & dotnet run --project (Join-Path $repo 'backend/SelfStorageSystem') -- --seed
    if ($LASTEXITCODE -ne 0) { throw 'Seeding failed.' }
}

Write-Host 'Local backend configuration ready. Existing configuration was preserved.'
Write-Host 'Start the API: dotnet run --project .\backend\SelfStorageSystem --launch-profile http'
