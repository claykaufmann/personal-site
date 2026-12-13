"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { CloudinaryImage } from "@/components/cloudinary-image";
import type { Photo } from "@/types/types";

interface PhotoLightboxProps {
  photos: Photo[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const SWIPE_PX = 50;

/**
 * Fullscreen view of one photo. Close with Escape, the X, or a tap on the
 * backdrop; move between photos with the arrow keys, the side buttons, or
 * a horizontal swipe.
 */
export function PhotoLightbox({
  photos,
  index,
  onIndexChange,
  onClose,
}: PhotoLightboxProps) {
  const photo = photos[index];
  const hasPrev = index > 0;
  const hasNext = index < photos.length - 1;
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const prev = () => hasPrev && onIndexChange(index - 1);
  const next = () => hasNext && onIndexChange(index + 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && index > 0) onIndexChange(index - 1);
      else if (e.key === "ArrowRight" && index < photos.length - 1)
        onIndexChange(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length, onIndexChange, onClose]);

  // Focus the close button on open, and return focus on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus();
  }, []);

  if (!photo) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.alt || `Photo ${index + 1} of ${photos.length}`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black animate-in fade-in duration-150"
      onClick={onClose}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touchStart.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
        if (dx < 0) next();
        else prev();
      }}
    >
      <div className="relative h-[100svh] w-screen p-4 sm:p-12">
        <div className="relative h-full w-full">
          <CloudinaryImage
            key={photo.url}
            src={photo.url}
            alt={photo.alt ?? ""}
            fill
            sizes="100vw"
            className="object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      </div>

      <button
        ref={closeRef}
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-3 top-3 rounded-full p-2 text-white/80 hover:text-white hover:bg-white/10 transition-colors"
      >
        <X className="size-6" />
      </button>

      {hasPrev && (
        <button
          type="button"
          aria-label="Previous photo"
          onClick={(e) => {
            e.stopPropagation();
            prev();
          }}
          className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/70 hover:text-white hover:bg-white/10 transition-colors hidden sm:block"
        >
          <ChevronLeft className="size-8" />
        </button>
      )}
      {hasNext && (
        <button
          type="button"
          aria-label="Next photo"
          onClick={(e) => {
            e.stopPropagation();
            next();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-white/70 hover:text-white hover:bg-white/10 transition-colors hidden sm:block"
        >
          <ChevronRight className="size-8" />
        </button>
      )}

      <p className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-white/60 tabular-nums">
        {index + 1} / {photos.length}
      </p>
    </div>,
    document.body
  );
}
