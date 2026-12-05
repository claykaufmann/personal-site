import fs from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import { cache } from 'react'
import type {
  FilmRoll,
  FilmRollFrontmatter,
  FilmRollSummary,
  FilmIndexIntro,
  Photo,
} from '@/types/types'
import { unstable_cache } from 'next/cache'
import { listPortfolioImages, CloudinaryResource } from './cloudinary'
import { FILM_IMAGE_PREFIX } from './cloudinary-loader'

/**
 * Film rolls are keyed by the date the roll was loaded:
 *
 *   markdown:   film/<YYYY>/<MM-DD>.md
 *   cloudinary: film/<YYYY>/<MM-DD>/
 *   url:        /photography/film/<YYYY>/<MM-DD>
 *
 * Two rolls loaded on the same day get a suffix, e.g. 04-01-b.
 */
const filmDir = join(process.cwd(), 'film')
const CLOUDINARY_ROOT = 'film'

const YEAR_RE = /^\d{4}$/
const ROLL_RE = /^(\d{2})-(\d{2})(?:-[a-z0-9]+)?$/

export type FilmRollKey = { year: string; roll: string }

/**
 * Film scans are private, so they're served through /film-image (which
 * checks the viewer's session) rather than from a public Cloudinary URL.
 *
 *   /film-image/<YYYY>/<MM-DD>/<publicId>
 *
 * The roll is part of the path because Cloudinary accounts with dynamic
 * folders give assets public IDs without the folder in them (e.g.
 * "KaufmanAA001_ryafue"), so the route can't tell a scan's roll from its ID.
 * The route only serves IDs that are actually in that roll's folder.
 * Pass `aspectRatio` (e.g. "3:2") to crop to that shape.
 */
const filmImageUrl = (
  key: FilmRollKey,
  publicId: string,
  options: { aspectRatio?: string } = {}
) =>
  `${FILM_IMAGE_PREFIX}${key.year}/${key.roll}/` +
  publicId.split('/').map(encodeURIComponent).join('/') +
  (options.aspectRatio ? `?ar=${encodeURIComponent(options.aspectRatio)}` : '')

const isValidKey = ({ year, roll }: FilmRollKey) =>
  YEAR_RE.test(year) && ROLL_RE.test(roll)

const keyToSlug = ({ year, roll }: FilmRollKey) => `${year}/${roll}`

/** Cloudinary folder holding a roll's scans. */
export const filmRollFolder = (key: FilmRollKey) =>
  `${CLOUDINARY_ROOT}/${keyToSlug(key)}`

/** Load date implied by the roll's path, e.g. 2026/04-01 -> 2026-04-01. */
const loadDate = ({ year, roll }: FilmRollKey) => {
  const [, mm, dd] = roll.match(ROLL_RE) ?? []
  return mm && dd ? `${year}-${mm}-${dd}` : undefined
}

const readRoll = (
  key: FilmRollKey
): { data: FilmRollFrontmatter; content: string } | null => {
  if (!isValidKey(key)) return null
  let raw: string
  try {
    raw = fs.readFileSync(join(filmDir, key.year, `${key.roll}.md`), 'utf8')
  } catch {
    return null
  }
  const parsed = matter(raw)
  return {
    data: parsed.data as FilmRollFrontmatter,
    content: parsed.content,
  }
}

const normalizeDate = (value: unknown): string | undefined => {
  if (!value) return undefined
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value)
}

/** `cover` is a filename inside the roll's folder, or a full public ID. */
const coverPhoto = (key: FilmRollKey, cover?: string): Photo | null => {
  if (!cover) return null
  // The /film-image route resolves a bare filename against the roll folder.
  return {
    url: filmImageUrl(key, cover, { aspectRatio: '3:2' }),
    width: 1600,
    height: 1067,
  }
}

const resourceToPhoto = (
  key: FilmRollKey,
  resource: CloudinaryResource
): Photo => {
  const filename = resource.public_id.split('/').pop() ?? ''
  return {
    url: filmImageUrl(key, resource.public_id),
    width: resource.width,
    height: resource.height,
    alt: filename.replace(/[-_]/g, ' '),
  }
}

/**
 * Load a roll's scans from Cloudinary. Returns [] when Cloudinary isn't
 * configured, the folder is empty, or the lookup fails, so the roll page
 * still renders instead of erroring.
 */
const getFilmRollPhotos = async (key: FilmRollKey): Promise<Photo[]> => {
  if (!process.env.CLOUDINARY_CLOUD_NAME) return []
  const folder = filmRollFolder(key)
  try {
    const resources = await listFolderCached(folder)
    return resources.map((r) => resourceToPhoto(key, r))
  } catch (e) {
    console.error(`Failed to load film roll folder "${folder}"`, e)
    return []
  }
}

// Roll pages render per request now (they check the viewer's login), so
// keep the Cloudinary folder listing cached for an hour like before.
const listFolderCached = unstable_cache(
  (folder: string) => listPortfolioImages(folder),
  ['film-roll-folder'],
  { revalidate: 3600 }
)

/**
 * Resolve a requested scan to a public ID in the roll's Cloudinary folder,
 * or null if it isn't one. Accepts the exact public ID, or a filename that
 * sits under the folder (fixed-folder accounts, `cover: frame-07`).
 */
export const resolveFilmRollImage = async (
  key: FilmRollKey,
  requested: string
): Promise<string | null> => {
  if (!isValidKey(key) || !readRoll(key)) return null
  const folder = filmRollFolder(key)
  const resources = await listFolderCached(folder)
  const ids = new Set(resources.map((r) => r.public_id))
  for (const id of [requested, `${folder}/${requested}`]) {
    if (ids.has(id)) return id
  }
  return null
}

export const getFilmRollKeys = (): FilmRollKey[] => {
  if (!fs.existsSync(filmDir)) return []
  return fs
    .readdirSync(filmDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && YEAR_RE.test(d.name))
    .flatMap((d) =>
      fs
        .readdirSync(join(filmDir, d.name))
        .filter((name) => name.endsWith('.md'))
        .map((name) => ({ year: d.name, roll: name.replace(/\.md$/, '') }))
    )
    .filter(isValidKey)
}

const toSummary = (
  key: FilmRollKey,
  data: FilmRollFrontmatter
): FilmRollSummary => ({
  slug: keyToSlug(key),
  title: data.title ?? keyToSlug(key),
  date: normalizeDate(data.date) ?? loadDate(key),
  camera: data.camera,
  stock: data.stock,
  location: data.location,
  coverImage: coverPhoto(key, data.cover),
})

export const getAllFilmRolls = (): FilmRollSummary[] =>
  getFilmRollKeys()
    .map((key) => {
      const roll = readRoll(key)
      return roll ? toSummary(key, roll.data) : null
    })
    .filter((r): r is FilmRollSummary => r !== null)
    // Slugs are YYYY/MM-DD, so newest-first is a reverse string sort.
    .sort((a, b) => b.slug.localeCompare(a.slug))

// cached per request so generateMetadata and the page share one Cloudinary call
export const getFilmRoll = cache(
  async ({ year, roll }: FilmRollKey): Promise<FilmRoll | null> => {
    const key = { year, roll }
    const file = readRoll(key)
    if (!file) return null
    return {
      ...toSummary(key, file.data),
      body: file.content.trim(),
      photos: await getFilmRollPhotos(key),
    }
  }
)

export const getFilmIndexIntro = (): FilmIndexIntro => {
  const path = join(filmDir, '_intro.md')
  try {
    const raw = fs.readFileSync(path, 'utf8')
    const parsed = matter(raw)
    return {
      title: (parsed.data.title as string) ?? 'Film',
      body: parsed.content.trim(),
    }
  } catch {
    return { title: 'Film', body: '' }
  }
}

/**
 * Format a roll date as "Month YYYY". Dates are parsed in UTC so a
 * "2026-04-01" roll doesn't show up as March when built west of UTC.
 */
export const formatRollDate = (date?: string): string | null => {
  if (!date) return null
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
}
