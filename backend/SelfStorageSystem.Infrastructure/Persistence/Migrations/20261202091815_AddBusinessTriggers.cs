using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SelfStorageSystem.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBusinessTriggers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "fee_rules_scope_code_start_uidx",
                schema: "core",
                table: "fee_rules");

            migrationBuilder.CreateIndex(
                name: "fee_rules_scope_code_start_uidx",
                schema: "core",
                table: "fee_rules",
                columns: new[] { "facility_id", "code", "valid_from" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.Sql(ReadEmbedded("AddBusinessTriggers.Up.sql"));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(ReadEmbedded("AddBusinessTriggers.Down.sql"));

            migrationBuilder.DropIndex(
                name: "fee_rules_scope_code_start_uidx",
                schema: "core",
                table: "fee_rules");

            migrationBuilder.CreateIndex(
                name: "fee_rules_scope_code_start_uidx",
                schema: "core",
                table: "fee_rules",
                columns: new[] { "facility_id", "code", "valid_from" },
                unique: true);
        }

        private static string ReadEmbedded(string fileName)
        {
            var assembly = typeof(AddBusinessTriggers).Assembly;
            var resourceName = assembly.GetManifestResourceNames()
                .Single(n => n.EndsWith("." + fileName, StringComparison.Ordinal));
            using var stream = assembly.GetManifestResourceStream(resourceName)!;
            using var reader = new StreamReader(stream);
            return reader.ReadToEnd();
        }
    }
}
