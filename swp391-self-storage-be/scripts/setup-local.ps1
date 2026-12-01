param(
    [string]$SqlServer = 'localhost',
    [ValidatePattern('^[A-Za-z][A-Za-z0-9_]{0,100}$')][string]$DatabaseName = 'SelfStoragePRN222',
    [switch]$InitializeDatabase
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Add-Type -AssemblyName System.Data
$connectionString = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$connectionString['Data Source'] = $SqlServer
$connectionString['Initial Catalog'] = $DatabaseName
$connectionString['Integrated Security'] = $true
$connectionString['TrustServerCertificate'] = $true
$connectionString['MultipleActiveResultSets'] = $true
if ($InitializeDatabase) {
    $master = New-Object System.Data.SqlClient.SqlConnectionStringBuilder($connectionString.ConnectionString)
    $master['Initial Catalog'] = 'master'
    $connection = New-Object System.Data.SqlClient.SqlConnection($master.ConnectionString)
    try {
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandText = 'SELECT COUNT(*) FROM sys.databases WHERE name = @databaseName'
        [void]$command.Parameters.AddWithValue('@databaseName', $DatabaseName)
        if ([int]$command.ExecuteScalar() -ne 0) { throw "$DatabaseName already exists. No database was changed. Run without -InitializeDatabase to keep it." }
        $command.Parameters.Clear()
        foreach ($file in @('SelfStoragePRN222_SQLServer_CleanInstall.sql', 'Migration_Add_StorageUnitCustomFields_And_PricingConfig.sql', 'Local_Test_Accounts.sql')) {
            $sql = (Get-Content (Join-Path $repo "database/$file") -Raw).Replace('SelfStoragePRN222', $DatabaseName)
            foreach ($batch in [regex]::Split($sql, '(?im)^\s*GO\s*(?:--[^\r\n]*)?$')) {
                if (-not [string]::IsNullOrWhiteSpace($batch)) {
                    $command.CommandText = $batch
                    $command.CommandTimeout = 120
                    [void]$command.ExecuteNonQuery()
                }
            }
        }
    } finally { $connection.Dispose() }
}
$configPath = Join-Path $repo 'backend/SelfStorageSystem/appsettings.json'
if (-not (Test-Path $configPath)) {
    $config = Get-Content (Join-Path $repo 'backend/SelfStorageSystem/appsettings.example.json') -Raw | ConvertFrom-Json
    $config.ConnectionStrings.DefaultConnection = $connectionString.ConnectionString
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $bytes = New-Object byte[] 48
        $random.GetBytes($bytes)
        $config.JwtSettings.Secret = [Convert]::ToBase64String($bytes)
        $random.GetBytes($bytes)
        $config.PaymentSettings.SePay.ApiKey = [Convert]::ToBase64String($bytes)
    } finally { $random.Dispose() }
    $config | ConvertTo-Json -Depth 8 | Set-Content $configPath -Encoding utf8
}
Write-Host 'Local backend configuration ready. Existing configuration was preserved. See README.md to start the API.'
