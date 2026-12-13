import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSelectedConfig, getSelectedPortfolio } from "@/lib/handlePortfolio";
import { PortfolioGallery } from "@/components/portfolio-gallery";

export const revalidate = 3600;

export function generateMetadata(): Metadata {
  const { title, description } = getSelectedConfig();
  return {
    title: `${title} | Clay Kaufmann`,
    description,
  };
}

export default async function SelectedPortfolioPage() {
  const portfolio = await getSelectedPortfolio();

  return (
    <section className="pt-6 pb-4">
      <div className="mx-auto max-w-5xl px-6">
        <Link
          href="/photography"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          Back to Photography
        </Link>

        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl lowercase">
          {portfolio.title}
        </h1>
      </div>

      <div className="mt-4">
        {portfolio.photos.length > 0 ? (
          <PortfolioGallery photos={portfolio.photos} />
        ) : (
          <p className="mx-auto max-w-5xl px-6 text-muted-foreground">
            No photos yet.
          </p>
        )}
      </div>
    </section>
  );
}
