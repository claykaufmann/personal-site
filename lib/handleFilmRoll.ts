import fs from 'fs'
import { join } from 'path'
import matter from 'gray-matter'
import type {
  FilmRoll,
  FilmRollFrontmatter,
  FilmRollSummary,
  FilmIndexIntro,
  Photo,
} from '@/types/types'
import { imageUrl, listPortfolioImages, CloudinaryResource } from './cloudinary'

const filmDir = join(process.cwd(), 'film')

const isRollFile = (name: string) =>
  name.endsWith('.md') && !name.startsWith('_')

const readRoll = (
  slug: string
): { data: FilmRollFrontmatter; content: string } | null => {
  const path = join(filmDir, `${slug}.md`)
  let raw: string
  try {
    raw = fs.readFileSync(path, 'utf8')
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

const coverPhoto = (publicId?: string): Photo | null => {
  if (!publicId) return null
  return {
    url: imageUrl(publicId, { width: 1600, crop: 'fill' }),
    width: 1600,
    height: 1067,
  }
}

export const getFilmRollSlugs = (): string[] => {
  if (!fs.existsSync(filmDir)) return []
  return fs
    .readdirSync(filmDir)
    .filter(isRollFile)
    .map((name) => name.replace(/\.md$/, ''))
}

export const getAllFilmRolls = (): FilmRollSummary[] => {
  const rolls = getFilmRollSlugs()
    .map((slug): FilmRollSummary | null => {
      const roll = readRoll(slug)
      if (!roll) return null
      return {
        slug,
        title: roll.data.title ?? slug,
        date: normalizeDate(roll.data.date),
        camera: roll.data.camera,
        stock: roll.data.stock,
        location: roll.data.location,
        coverImage: coverPhoto(roll.data.cover),
      }
    })
    .filter((r): r is FilmRollSummary => r !== null)

  return rolls.sort((a, b) => {
    if (!a.date) return 1
    if (!b.date) return -1
    return b.date.localeCompare(a.date)
  })
}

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

const resourceToPhoto = (resource: CloudinaryResource): Photo => {
  const filename = resource.public_id.split('/').pop() ?? ''
  return {
    url: imageUrl(resource.public_id, { width: 1600, crop: 'scale' }),
    width: resource.width,
    height: resource.height,
    alt: filename.replace(/[-_]/g, ' '),
  }
}

/**
 * Load a roll's scans from its Cloudinary folder. Returns [] when the roll
 * has no folder yet (placeholder rolls), Cloudinary isn't configured, or the
 * lookup fails, so the roll page still renders instead of erroring.
 */
const getFilmRollPhotos = async (folder?: string): Promise<Photo[]> => {
  if (!folder || !process.env.CLOUDINARY_CLOUD_NAME) return []
  try {
    const resources = await listPortfolioImages(folder)
    return resources.map(resourceToPhoto)
  } catch (e) {
    console.error(`Failed to load film roll folder "${folder}"`, e)
    return []
  }
}

export const getFilmRollBySlug = async (
  slug: string
): Promise<FilmRoll | null> => {
  // Only serve slugs that map to a real roll file (blocks _intro and odd paths).
  if (!getFilmRollSlugs().includes(slug)) return null
  const roll = readRoll(slug)
  if (!roll) return null
  return {
    slug,
    title: roll.data.title ?? slug,
    date: normalizeDate(roll.data.date),
    camera: roll.data.camera,
    stock: roll.data.stock,
    location: roll.data.location,
    coverImage: coverPhoto(roll.data.cover),
    body: roll.content.trim(),
    photos: await getFilmRollPhotos(roll.data.folder),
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
