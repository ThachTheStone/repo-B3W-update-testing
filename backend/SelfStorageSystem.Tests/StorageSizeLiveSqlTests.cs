using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Moq;
using SelfStorageSystem.Application.Interfaces;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Contracts.Staff;
namespace SelfStorageSystem.Tests;

[Trait("Category", "LiveSql")]
public class StorageSizeLiveSqlTests : IClassFixture<SqlServerCleanInstallFixture>
{
    private readonly SqlServerCleanInstallFixture fixture;
    public StorageSizeLiveSqlTests(SqlServerCleanInstallFixture fixture) => this.fixture = fixture;
    [Fact]
    public async Task StorageSizes_MigrationAndStaffFilter_UseDatabaseSizeCode()
    {
        await using var sql = new Microsoft.Data.SqlClient.SqlConnection(fixture.ConnectionString);
        await sql.OpenAsync();
        foreach (var file in new[]{"Migration_Storage_Model_V2.sql", "Migration_Storage_Size_Code_Legacy.sql"}) {
            var path = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"..","..","..","..","..","database",file));
            foreach(var batch in System.Text.RegularExpressions.Regex.Split(await File.ReadAllTextAsync(path), @"^\s*GO\s*$", System.Text.RegularExpressions.RegexOptions.Multiline)) {
                if(string.IsNullOrWhiteSpace(batch)) continue;
                await using var command=sql.CreateCommand(); command.CommandText=batch; await command.ExecuteNonQueryAsync();
            }
        }
        await using(var command=sql.CreateCommand()) {
            command.CommandText="INSERT INTO core.storage_units(facility_id,unit_type_id,area_id,unit_code,physical_status,is_listed) SELECT 1,id,3,CONCAT('SIZE-AUDIT-',code),'available',1 FROM core.unit_types WHERE code IN ('STD-S','STD-M','STD-L','FRZ-S','FRZ-M','FRZ-L')";
            await command.ExecuteNonQueryAsync();
        }
        await using var app=new SqlServerWebFactory(fixture.ConnectionString);
        using var client=app.CreateClient();
        var login=await client.PostAsJsonAsync("/api/v1/auth/login",new {email="staff.hcm@example.test",password="Pass@123"});
        login.EnsureSuccessStatusCode();
        var token=JsonDocument.Parse(await login.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",token);
        foreach(var pair in new[]{("small",4m),("medium",20m),("large",120m)}) {
            var response=await client.GetAsync($"/api/v1/staff/units?facilityId=1&sizeCategory={pair.Item1}");
            response.EnsureSuccessStatusCode();
            var rows=JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("data").EnumerateArray().ToArray();
            Assert.NotEmpty(rows);
            Assert.All(rows,row=>Assert.Equal(pair.Item1,row.GetProperty("sizeCode").GetString()));
            var newRows=rows.Where(row=>row.GetProperty("unitCode").GetString()!.StartsWith("SIZE-AUDIT-")).ToArray();
            Assert.Equal(2,newRows.Length);
            Assert.All(newRows,row=>Assert.Equal(pair.Item2,row.GetProperty("areaM2").GetDecimal()));
        }
    }

}
