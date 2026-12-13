"use client";

import { useRef, useEffect, useState } from "react";
import { CloudinaryImage } from "@/components/cloudinary-image";
import { PhotoLightbox } from "@/components/photo-lightbox";
import type { Photo } from "@/types/types";

interface PortfolioGalleryProps {
  photos: Photo[];
}

export function PortfolioGallery({ photos }: PortfolioGalleryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [thumbLeft, setThumbLeft] = useState(0);
  const [thumbWidth, setThumbWidth] = useState(1);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const lightboxOpen = useRef(false);
  lightboxOpen.current = openIndex !== null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Constrain body to viewport so footer stays visible, no vertical scroll
    document.body.style.height = "100svh";
    document.body.style.overflowY = "hidden";

    const handleWheel = (e: WheelEvent) => {
      if (lightboxOpen.current) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    const updateScroll = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const ratio = clientWidth / scrollWidth;
      const maxScroll = scrollWidth - clientWidth;
      setThumbWidth(ratio);
      setThumbLeft(maxScroll > 0 ? (scrollLeft / maxScroll) * (1 - ratio) : 0);
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    updateScroll();
    el.addEventListener("scroll", updateScroll);

    return () => {
      document.body.style.height = "";
      document.body.style.overflowY = "";
      window.removeEventListener("wheel", handleWheel);
      el.removeEventListener("scroll", updateScroll);
    };
  }, []);

  return (
    <div>
      <div
        ref={containerRef}
        className="flex gap-3 overflow-x-auto overflow-y-hidden items-center scrollbar-none"
        style={{ height: "60svh", paddingLeft: "10vw", paddingRight: "6vw" }}
      >
        {photos.map((photo, i) => (
          <button
            key={photo.url}
            type="button"
            onClick={() => setOpenIndex(i)}
            aria-label={`View ${photo.alt || `photo ${i + 1}`} fullscreen`}
            className="flex-none h-full py-4 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <CloudinaryImage
              src={photo.url}
              alt={photo.alt ?? ""}
              width={photo.width}
              height={photo.height}
              className="h-full w-auto object-contain rounded-sm"
              // Rendered at the row height (60vh minus 2rem padding), so
              // its width is that height times the photo's aspect ratio.
              sizes={`calc((60vh - 2rem) * ${(photo.width / photo.height).toFixed(3)})`}
            />
          </button>
        ))}
      </div>

      {openIndex !== null && (
        <PhotoLightbox
          photos={photos}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}

      {/* Scrollbar */}
      <div className="relative h-px bg-border mx-[10vw] mt-3">
        <div
          className="absolute top-0 h-full bg-foreground"
          style={{
            width: `${thumbWidth * 100}%`,
            left: `${thumbLeft * 100}%`,
          }}
        />
      </div>
    </div>
  );
}
