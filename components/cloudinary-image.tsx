"use client";

import Image, { type ImageProps } from "next/image";
import { cloudinaryLoader } from "@/lib/cloudinary-loader";

/**
 * next/image backed by Cloudinary. Pass a URL from `sourceUrl()`; each
 * srcset width is fetched straight from Cloudinary at that size.
 */
export function CloudinaryImage(props: Omit<ImageProps, "loader">) {
  return <Image {...props} loader={cloudinaryLoader} />;
}
