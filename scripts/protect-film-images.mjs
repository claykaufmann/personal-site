#!/usr/bin/env node
/**
 * Make every film scan on Cloudinary private.
 *
 * Moves assets under the `film/` folder from the public "upload" delivery
 * type to "authenticated", which has no public URL: they can then only be
 * fetched with a signed URL, which the site's /film-image route makes for
 * signed-in, allowed viewers. Public IDs and folders stay the same, and the
 * old public URLs are purged from Cloudinary's CDN.
 *
 * Safe to re-run: run it again after uploading a new roll.
 *
 *   node --env-file=.env.local scripts/protect-film-images.mjs            # dry run
 *   node --env-file=.env.local scripts/protect-film-images.mjs --apply
 */
import { v2 as cloudinary } from "cloudinary";

const apply = process.argv.includes("--apply");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

if (!process.env.CLOUDINARY_CLOUD_NAME) {
  console.error("Set CLOUDINARY_* env vars (e.g. --env-file=.env.local).");
  process.exit(1);
}

const publicAssets = [];
let cursor;
do {
  const page = await cloudinary.search
    .expression("folder:film/* AND resource_type:image AND type:upload")
    .max_results(500)
    .next_cursor(cursor)
    .execute();
  publicAssets.push(...page.resources);
  cursor = page.next_cursor;
} while (cursor);

console.log(`${publicAssets.length} public film scan(s) found.`);
if (!apply) {
  for (const r of publicAssets) console.log(`  ${r.public_id}`);
  console.log("Dry run. Re-run with --apply to make them private.");
  process.exit(0);
}

for (const r of publicAssets) {
  await cloudinary.uploader.rename(r.public_id, r.public_id, {
    type: "upload",
    to_type: "authenticated",
    invalidate: true,
  });
  console.log(`  private: ${r.public_id}`);
}
console.log("Done.");
