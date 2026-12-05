import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { formatRollDate, getFilmRoll } from "@/lib/handleFilmRoll";
import { PortfolioGallery } from "@/components/portfolio-gallery";
import { requireFilmAccess } from "@/lib/film-access";

// Rolls are private, so pages render per request after the login check
// instead of being prebuilt. Unknown rolls still 404 (getFilmRoll -> null).
type Params = { year: string; roll: string };

const rollPath = ({ year, roll }: Params) =>
  `/photography/film/${encodeURIComponent(year)}/${encodeURIComponent(roll)}`;

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const p = await params;
  await requireFilmAccess(rollPath(p));
  const roll = await getFilmRoll(p);
  if (!roll) return {};

  const description = [roll.camera, roll.stock, roll.location]
    .filter(Boolean)
    .join(" · ");

  return {
    title: `${roll.title} | Film | Clay Kaufmann`,
    description: description || undefined,
  };
}

export default async function FilmRollPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const p = await params;
  await requireFilmAccess(rollPath(p));
  const roll = await getFilmRoll(p);
  if (!roll) notFound();

  const date = formatRollDate(roll.date);
  const details = [
    { label: "camera", value: roll.camera },
    { label: "stock", value: roll.stock },
    { label: "location", value: roll.location },
    { label: "date", value: date },
  ].filter((d): d is { label: string; value: string } => Boolean(d.value));

  return (
    <section className="pt-6 pb-4">
      <div className="mx-auto max-w-5xl px-6">
        <Link
          href="/photography/film"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          Back to Film
        </Link>

        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl lowercase">
          {roll.title}
        </h1>

        {details.length > 0 && (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm lowercase">
            {details.map((d) => (
              <div key={d.label} className="flex gap-1.5">
                <dt className="text-muted-foreground">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {roll.body && (
          <div className="mt-3 max-w-2xl prose prose-sm prose-neutral dark:prose-invert prose-p:text-muted-foreground prose-p:leading-relaxed">
            <ReactMarkdown>{roll.body}</ReactMarkdown>
          </div>
        )}
      </div>

      {roll.photos.length > 0 ? (
        <div className="mt-4">
          <PortfolioGallery photos={roll.photos} />
        </div>
      ) : (
        <div className="mx-auto max-w-5xl px-6">
          <p className="mt-12 text-muted-foreground lowercase">
            scans coming soon.
          </p>
        </div>
      )}
    </section>
  );
}
