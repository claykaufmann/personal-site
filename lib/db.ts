import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Postgres (Neon) for film access requests. Optional: with DATABASE_URL
 * unset, `getSql()` returns null and the film rolls fall back to
 * FILM_ALLOWED_EMAILS, exactly as before the database existed.
 */
export const dbConfigured = Boolean(process.env.DATABASE_URL);

let sql: NeonQueryFunction<false, false> | undefined;
export const getSql = () =>
  dbConfigured ? (sql ??= neon(process.env.DATABASE_URL!)) : null;
