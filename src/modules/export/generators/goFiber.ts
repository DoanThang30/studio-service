import {
  type BackendGenerator,
  type BackendGeneratorInput,
  type GeneratedFile,
  generateDomainMigrationSql,
  generateSeedSql,
} from './types.js';

export class GoFiberGenerator implements BackendGenerator {
  readonly languageId = 'go';
  readonly displayName = 'Go 1.22 (Fiber + pgx)';

  generate(input: BackendGeneratorInput): GeneratedFile[] {
    const files: GeneratedFile[] = [
      {
        path: 'backend/go.mod',
        content: `module ${input.manifest.projectSlug}-backend\n\ngo 1.22\n\nrequire (\n\tgithub.com/gofiber/fiber/v2 v2.52.5\n\tgithub.com/jackc/pgx/v5 v5.7.1\n)\n`,
      },
      {
        path: 'backend/Dockerfile',
        content: `FROM golang:1.22-alpine AS builder\nWORKDIR /src\nCOPY . .\nRUN go mod tidy && CGO_ENABLED=0 go build -o /out/app .\nFROM alpine:3.20\nCOPY --from=builder /out/app /app/app\nEXPOSE 4000\nENTRYPOINT ["/app/app"]\n`,
      },
      {
        path: 'backend/migrations/001_domain_schema.sql',
        content: generateDomainMigrationSql(input.schemas),
      },
    ];

    if (input.includeSeedSql) {
      files.push({ path: 'backend/migrations/002_seed_data.sql', content: generateSeedSql(input.schemas, input.seedRecords) });
    }

    const routes = input.schemas
      .map(
        (s) => `\tapp.Get("/api/${s.collection_name}", func(c *fiber.Ctx) error {
\t\treturn c.JSON(fiber.Map{"collection": "${s.collection_name}", "status": "ready"})
\t})`,
      )
      .join('\n');

    files.push({
      path: 'backend/main.go',
      content: `package main

import (
\t"log"
\t"os"

\t"github.com/gofiber/fiber/v2"
)

func main() {
\tapp := fiber.New()
\tapp.Get("/health", func(c *fiber.Ctx) error {
\t\treturn c.JSON(fiber.Map{"status": "ok", "project": "${input.manifest.projectSlug}"})
\t})
${routes}
\tport := os.Getenv("PORT")
\tif port == "" {
\t\tport = "4000"
\t}
\tlog.Fatal(app.Listen(":" + port))
}
`,
    });
    return files;
  }
}
