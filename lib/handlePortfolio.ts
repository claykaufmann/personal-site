import { PortfolioInfo, Photo } from '@/types/types'
import {
  listPortfolioImages,
  sourceUrl,
  CloudinaryResource,
} from './cloudinary'
import fs from 'fs'
import { join } from 'path'

const selectedConfigPath = join(process.cwd(), 'portfolios', 'selected.json')

interface SelectedConfig {
  title: string
  description: string
  /** Cloudinary folder the selected portfolio's photos are read from. */
  folder: string
}

export const getSelectedConfig = (): SelectedConfig => {
  const data = JSON.parse(fs.readFileSync(selectedConfigPath, 'utf8'))
  return {
    title: data.title ?? 'Selected',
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

export const getSelectedPortfolio = async (): Promise<PortfolioInfo> => {
  const { title, description, folder } = getSelectedConfig()
  const resources = await listPortfolioImages(folder)

  return {
    title,
    slug: 'selected',
    description,
    photos: resources.map(resourceToPhoto),
  }
}
