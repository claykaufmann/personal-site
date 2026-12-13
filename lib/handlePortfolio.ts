import { PortfolioInfo, Photo } from '@/types/types'
import {
  listPortfolioImages,
  sourceUrl,
  CloudinaryResource,
} from './cloudinary'
import fs from 'fs'
import { join } from 'path'

const digitalConfigPath = join(process.cwd(), 'portfolios', 'digital.json')

interface DigitalConfig {
  title: string
  description: string
  /** Cloudinary folder the digital portfolio's photos are read from. */
  folder: string
}

export const getDigitalConfig = (): DigitalConfig => {
  const data = JSON.parse(fs.readFileSync(digitalConfigPath, 'utf8'))
  return {
    title: data.title ?? 'Digital',
    description: data.description ?? '',
    folder: data.folder ?? 'best',
  }
}

function resourceToPhoto(resource: CloudinaryResource): Photo {
  const filename = resource.public_id.split('/').pop() ?? ''
  const alt = filename.replace(/[-_]/g, ' ')

  return {
    url: sourceUrl(resource.public_id),
    width: resource.width,
    height: resource.height,
    alt,
  }
}

export const getDigitalPortfolio = async (): Promise<PortfolioInfo> => {
  const { title, description, folder } = getDigitalConfig()
  const resources = await listPortfolioImages(folder)

  return {
    title,
    slug: 'digital',
    description,
    photos: resources.map(resourceToPhoto),
  }
}
