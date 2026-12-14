#!/usr/bin/env node
/**
 * Set up the film access database.
 *
 * Applies db/schema.sql (safe to re-run), then copies every address in
 * FILM_ALLOWED_EMAILS in as `approved` with provider `env_import`, so
 * everyone on today's list keeps access. Existing rows are left alone.
 * The site picks up imported rows within 5 minutes (the access cache).
 *
 *   node --env-file=.env.local scripts/db-migrate.mjs            # dry run
 *   node --env-file=.env.local scripts/db-migrate.mjs --apply
 *
 * Later schema changes go in db/*.sql files run the same way.
 */
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const apply = process.argv.includes("--apply");

if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL (e.g. --env-file=.env.local).");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const schemaFile = new URL("../db/schema.sql", import.meta.url);
const schema = await readFile(schemaFile, "utf8");

const emails = [
  ...new Set(
    (process.env.FILM_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => /^[^\s@]+@[^\s@]+$/.test(e))
  ),
];

console.log(`Schema: ${schemaFile.pathname}`);
console.log(`${emails.length} email(s) in FILM_ALLOWED_EMAILS to import:`);
for (const e of emails) console.log(`  ${e}`);

if (!apply) {
  console.log("Dry run. Re-run with --apply to write to the database.");
  process.exit(0);
}

// The Neon HTTP driver runs one statement per query, so the schema file
// separates statements with a ";" followed by a blank line.
const statements = schema
  .split(/;[ \t]*(?:\n[ \t]*\n|\s*$)/)
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);
for (const statement of statements) await sql.query(statement);
console.log(`Applied ${statements.length} schema statement(s).`);

// One statement, so the import is all or nothing.
const imported = await sql.query(
  `insert into film_access (email, provider, status, decided_at)
   select email, 'env_import', 'approved', now()
   from unnest($1::text[]) as email
   on conflict (email) do nothing
   returning email`,
  [emails]
);
const added = imported.length;
console.log(`Imported ${added} new approved email(s). Done.`);
