import {
  type BackendGenerator,
  type BackendGeneratorInput,
  type GeneratedFile,
  generateDomainMigrationSql,
  generateSeedSql,
} from './types.js';

export class CSharpDotnetGenerator implements BackendGenerator {
  readonly languageId = 'csharp-dotnet';
  readonly displayName = 'C# (.NET 9 Minimal API + Npgsql)';

  generate(input: BackendGeneratorInput): GeneratedFile[] {
    const files: GeneratedFile[] = [
      {
        path: 'backend/migrations/001_domain_schema.sql',
        content: generateDomainMigrationSql(input.schemas),
      },
      {
        path: 'backend/App.csproj',
        content: `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Npgsql" Version="9.0.2" />
    <PackageReference Include="Dapper" Version="2.1.35" />
  </ItemGroup>
</Project>
`,
      },
      {
        path: 'backend/Dockerfile',
        content: `FROM mcr.microsoft.com/dotnet/sdk:9.0-alpine AS build\nWORKDIR /src\nCOPY . .\nRUN dotnet publish -c Release -o /out\nFROM mcr.microsoft.com/dotnet/aspnet:9.0-alpine\nWORKDIR /app\nCOPY --from=build /out .\nEXPOSE 4000\nENTRYPOINT ["dotnet", "App.dll"]\n`,
      },
    ];

    if (input.includeSeedSql) {
      files.push({ path: 'backend/migrations/002_seed_data.sql', content: generateSeedSql(input.schemas, input.seedRecords) });
    }

    const endpoints = input.schemas
      .map(
        (s) => `app.MapGet("/api/${s.collection_name}", async (int page = 1, int limit = 20) => {
    page = Math.Max(1, page); limit = Math.Clamp(limit, 1, 100);
    await using var conn = new NpgsqlConnection(connStr);
    var total = await conn.ExecuteScalarAsync<long>("SELECT COUNT(*) FROM ${s.collection_name}");
    var items = await conn.QueryAsync("SELECT * FROM ${s.collection_name} ORDER BY created_at DESC LIMIT @limit OFFSET @offset", new { limit, offset = (page - 1) * limit });
    var totalPages = total == 0 ? 0 : (int)Math.Ceiling(total / (double)limit);
    return Results.Ok(new { items, pagination = new { page, limit, total_items = total, total_pages = totalPages, has_next = page < totalPages, has_prev = page > 1 } });
});`,
      )
      .join('\n');

    files.push({
      path: 'backend/Program.cs',
      content: `using Dapper;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var connStr = Environment.GetEnvironmentVariable("DATABASE_URL") ?? "";

app.MapGet("/health", () => Results.Ok(new { status = "ok", project = "${input.manifest.projectSlug}" }));
${endpoints}

app.Run("http://0.0.0.0:" + (Environment.GetEnvironmentVariable("PORT") ?? "4000"));
`,
    });
    return files;
  }
}
