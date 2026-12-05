import type { ImageLoaderProps } from 'next/image'

const UPLOAD_MARKER = '/image/upload/'
export const FILM_IMAGE_PREFIX = '/film-image/'

// A Cloudinary transformation segment, e.g. "c_fill,ar_3:2,g_auto".
const TRANSFORM_SEGMENT = /^[a-z]{1,3}_[^,/]+(,[a-z]{1,3}_[^,/]+)*$/

/**
 * next/image loader that asks Cloudinary for each srcset width directly,
 * so Vercel never re-encodes the photo.
 *
 * `src` is a Cloudinary delivery URL with no size in it, optionally with
 * one leading transformation segment (for crops), e.g.
 *   https://res.cloudinary.com/<cloud>/image/upload/<publicId>
 *   https://res.cloudinary.com/<cloud>/image/upload/c_fill,ar_3:2,g_auto/<publicId>
 *
 * c_limit never upscales past the original, and q_auto:best keeps film
 * grain intact.
 */
export function cloudinaryLoader({ src, width, quality }: ImageLoaderProps): string {
  // Private film scans go through /film-image, which takes the size as
  // query params and fetches from Cloudinary server-side.
  if (src.startsWith(FILM_IMAGE_PREFIX)) {
    const sep = src.includes('?') ? '&' : '?'
    return `${src}${sep}w=${width}${quality ? `&q=${quality}` : ''}`
  }

  const at = src.indexOf(UPLOAD_MARKER)
  if (at === -1) return src

  const base = src.slice(0, at + UPLOAD_MARKER.length)
  let rest = src.slice(at + UPLOAD_MARKER.length)

  const segments: string[] = []
  const firstSlash = rest.indexOf('/')
  if (firstSlash !== -1 && TRANSFORM_SEGMENT.test(rest.slice(0, firstSlash))) {
    segments.push(rest.slice(0, firstSlash))
    rest = rest.slice(firstSlash + 1)
  }
  segments.push(`w_${width},c_limit,q_${quality ?? 'auto:best'},f_auto`)

  return `${base}${segments.join('/')}/${rest}`
}
