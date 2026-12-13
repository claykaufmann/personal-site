import { NextRequest, NextResponse } from "next/server";
import { cloudinary } from "@/lib/cloudinary";
import { getFilmViewer } from "@/lib/film-access";
import { resolveFilmRollImage } from "@/lib/handleFilmRoll";

/**
 * Serves film scans to signed-in, allowed viewers only.
 *
 *   /film-image/<YYYY>/<MM-DD>/<publicId>?w=1200[&ar=3:2][&q=auto:best]
 *
 * Only public IDs found in that roll's Cloudinary folder are served. The
 * roll is in the path because dynamic-folder accounts give assets public
 * IDs without their folder, so the ID alone can't be checked.
 *
 * The scans are stored on Cloudinary as "authenticated" assets, which have
 * no public URL. This route checks the session, builds a signed Cloudinary
 * URL on the server and streams the image back, so the signed URL never
 * reaches the browser.
 *
 * Scans still stored as public "upload" assets (not yet moved with
 * scripts/protect-film-images.mjs) are served too, as a fallback.
 */

const AR_RE = /^\d{1,2}:\d{1,2}$/;
const Q_RE = /^(auto(:(best|good|eco|low))?|\d{1,3})$/;

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

const clampWidth = (w: string | null) => {
  const n = Number.parseInt(w ?? "", 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 16), 4096) : 1600;
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ year: string; roll: string; id: string[] }> }
) {
  const viewer = await getFilmViewer();
  if (viewer.status !== "allowed") {
    return new NextResponse("Not found", { status: 404 });
  }

  const { year, roll, id } = await params;
  const requested = id.map(safeDecode).join("/");
  const publicId = await resolveFilmRollImage({ year, roll }, requested).catch(
    () => null
  );
  if (!publicId) {
    return new NextResponse("Not found", { status: 404 });
  }

  const search = req.nextUrl.searchParams;
  const ar = search.get("ar");
  const q = search.get("q");

  const transformation = [
    ...(ar && AR_RE.test(ar)
      ? [{ crop: "fill", aspect_ratio: ar, gravity: "auto" }]
      : []),
    {
      width: clampWidth(search.get("w")),
      crop: "limit",
      quality: q && Q_RE.test(q) ? q : "auto:best",
      fetch_format: "auto",
    },
  ];

  // f_auto picks a format from the Accept header, so pass the browser's on.
  const accept = req.headers.get("accept") ?? "image/*";

  let upstream: Response | null = null;
  for (const type of ["authenticated", "upload"]) {
    const url = cloudinary.url(publicId, {
      type,
      sign_url: true,
      secure: true,
      urlAnalytics: false,
      transformation,
    });
    upstream = await fetch(url, { headers: { accept } });
    if (upstream.ok) break;
  }

  if (!upstream?.ok || !upstream.body) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "image/jpeg",
      // Private: only the viewer's browser may cache it, never a CDN. One
      // hour, so someone whose access is revoked loses even cached scans soon.
      "cache-control": "private, max-age=3600",
      vary: "Accept, Cookie",
    },
  });
}
