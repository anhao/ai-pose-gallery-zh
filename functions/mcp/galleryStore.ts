import type {
  AssetLoader,
  CharacterCardRecord,
  CostumeRecord,
  EnCharacterTranslation,
  GalleryItemType,
  PortraitRecord,
  PoseAssetMode,
  PoseRecord,
} from './types.ts'

export const NSFW_POSE_SYSTEMS = new Set(['全身单人・性感魅惑', '双人亲密・浪漫张力'])
export const NSFW_COSTUME_CATEGORIES = new Set(['内衣・睡衣', '性感穿搭'])

export const POSE_ANGLES = ['正面', '斜侧', '侧面', '俯视', '仰视'] as const

export function isNsfwPose(item: PoseRecord): boolean {
  return NSFW_POSE_SYSTEMS.has(item.体系)
}

export function isNsfwCostume(item: CostumeRecord): boolean {
  return Boolean(item.敏感) || NSFW_COSTUME_CATEGORIES.has(item.分类)
}

export function resolvePublicUrl(origin: string, rawPath: string): string {
  if (!rawPath) return ''
  if (/^https?:\/\//i.test(rawPath)) return rawPath
  const cleanOrigin = origin.replace(/\/+$/, '')
  const cleanPath = rawPath.replace(/^\/+/, '')
  return `${cleanOrigin}/${cleanPath}`
}

export function isLocalAssetPath(rawPath: string): boolean {
  return Boolean(rawPath) && !/^https?:\/\//i.test(rawPath) && !rawPath.startsWith('data:')
}

export function poseLineartImagePath(pose: PoseRecord): string {
  if (pose.线稿图) return pose.线稿图.replace(/^\/+/, '')
  const clean = (pose.原图 || '').replace(/^\/+/, '')
  if (clean.startsWith('img/lineart/')) return clean
  if (clean.startsWith('img/')) {
    return `img/lineart/${clean.slice('img/'.length).replace(/\.(png|jpe?g)$/i, '.webp')}`
  }
  return clean
}

export function poseDepthImagePath(rawOrPose: string | PoseRecord): string {
  if (typeof rawOrPose !== 'string') {
    if (rawOrPose.深度图) return rawOrPose.深度图.replace(/^\/+/, '')
    return poseDepthImagePath(rawOrPose.原图)
  }
  const rawPath = rawOrPose
  if (!rawPath || /^https?:\/\//i.test(rawPath)) return rawPath
  const clean = rawPath.replace(/^\/+/, '')
  if (clean.startsWith('img/depth/')) return clean
  if (clean.startsWith('img/')) {
    return `img/depth/${clean.slice('img/'.length).replace(/\.(png|jpe?g)$/i, '.webp')}`
  }
  return clean
}

export function poseDepthThumbPath(rawOrPose: string | PoseRecord): string {
  if (typeof rawOrPose !== 'string') {
    return poseDepthImagePath(rawOrPose)
  }
  const rawPath = rawOrPose
  if (!rawPath || /^https?:\/\//i.test(rawPath)) return rawPath
  const clean = rawPath.replace(/^\/+/, '')
  if (clean.startsWith('img/depth/')) return clean
  if (clean.startsWith('thumbs/')) {
    return `img/depth/${clean.slice('thumbs/'.length).replace(/\.(jpe?g|png)$/i, '.webp')}`
  }
  if (clean.startsWith('img/')) {
    return `img/depth/${clean.slice('img/'.length).replace(/\.(png|jpe?g)$/i, '.webp')}`
  }
  return clean
}

export function resolvePoseMode(mode?: string, useDepth?: boolean): PoseAssetMode {
  if (mode === 'lineart' || mode === 'depth' || mode === '3d') return mode
  if (mode === 'mannequin') return '3d'
  return useDepth ? 'depth' : '3d'
}

export function poseAssetPathForMode(pose: PoseRecord, mode: PoseAssetMode, thumb = false): string {
  if (mode === 'lineart') return poseLineartImagePath(pose)
  if (mode === 'depth') return poseDepthImagePath(pose)
  return thumb ? pose.缩略图 : pose.原图
}

export function poseGroupKey(pose: PoseRecord): string {
  return pose.id.replace(/_(front|diag|side|high|low|top|back)$/i, '')
}

function tokenizeQuery(query?: string): string[] {
  if (!query) return []
  return query
    .trim()
    .toLowerCase()
    .split(/[\s,，、/|]+/)
    .map((t) => t.trim())
    .filter(Boolean)
}

function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  if (!tokens.length) return true
  const lower = haystack.toLowerCase()
  return tokens.every((tok) => lower.includes(tok))
}

function sampleArray<T>(items: T[], count: number): T[] {
  const arr = [...items]
  const limit = Math.min(count, arr.length)
  for (let i = 0; i < limit; i++) {
    const j = i + Math.floor(Math.random() * (arr.length - i))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr.slice(0, limit)
}

function countBy<T>(items: T[], getKey: (item: T) => string): Array<{ name: string; count: number }> {
  const map = new Map<string, number>()
  for (const item of items) {
    const key = getKey(item)
    if (!key) continue
    map.set(key, (map.get(key) || 0) + 1)
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

function clampLimit(raw: unknown, fallback = 6, max = 20): number {
  const n = typeof raw === 'number' ? Math.floor(raw) : fallback
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.min(n, max)
}

function clampOffset(raw: unknown): number {
  const n = typeof raw === 'number' ? Math.floor(raw) : 0
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function costumeAttribution(item: CostumeRecord): { source: string; source_url: string; license: string } {
  if (item.source === 'charadb') {
    return {
      source: item.来源 || 'たき AI · CharaDB',
      source_url: item.来源地址 || 'https://charadb-2fi.pages.dev/',
      license: 'Metadata CC0; images loaded from original site for personal AI reference only (no real-person, minor, or redistribution use)',
    }
  }
  if (item.source === 'shisei') {
    return {
      source: item.来源 || 'Shisei · wquguru',
      source_url: item.来源地址 || 'https://github.com/wquguru/shisei',
      license: 'CC0 1.0 (AI-generated Chinese historical costume reference; attribution appreciated)',
    }
  }
  if (item.source === 'gia-anime') {
    return {
      source: item.来源 || 'ギア · 动漫服装 (@giaaibusi)',
      source_url: item.来源地址 || 'https://ai-costume-anime-gallery.pages.dev/',
      license: 'Original creator ギア (@giaaibusi); free for personal learning & AI generation reference, no commercial resale/redistribution',
    }
  }
  return {
    source: 'ギア · 现实服装 (@giaaibusi)',
    source_url: 'https://ai-costume-gallery.pages.dev/',
    license: 'Original creator ギア (@giaaibusi); free for personal learning & AI generation reference, no commercial resale/redistribution',
  }
}

export interface SerializedCharacter {
  type: 'character'
  id: string
  name: string
  name_en?: string
  category: string
  category_en?: string
  style: string
  gender: string
  age: string
  height: string
  hair: string
  hair_en?: string
  title: string
  title_en?: string
  outfit_summary: string
  outfit_summary_en?: string
  tags: string[]
  palette: string[]
  dimensions: { width: number; height: number }
  image_url: string
  thumbnail_url: string
  page_url: string
  license: string
}

export interface SerializedPose {
  type: 'pose'
  id: string
  pose_number: string
  system: string
  system_en?: string
  category: string
  category_en?: string
  name: string
  name_en?: string
  angle: string
  angle_en?: string
  is_nsfw: boolean
  mode: PoseAssetMode
  image_url: string
  thumbnail_url: string
  model_3d_url: string
  mannequin_url: string
  lineart_url: string
  depth_url: string
  depth_thumbnail_url: string
  page_url: string
  license: string
}

export interface SerializedCostume {
  type: 'costume'
  id: string
  tier: '现实' | '二次元'
  category: string
  category_en?: string
  name: string
  name_en?: string
  japanese_name?: string
  tags: string[]
  english_keywords: string
  is_nsfw: boolean
  image_url: string
  preview_url: string
  thumbnail_url: string
  views?: Array<{
    id: string
    label: string
    image_url: string
    thumbnail_url: string
  }>
  source: string
  source_url: string
  license: string
  page_url: string
}

export interface SerializedPortrait {
  type: 'portrait'
  id: string
  section: string
  hair_length: string
  hairstyle: string
  hairstyle_en?: string
  title: string
  featured: boolean
  popular: boolean
  dimensions: { width: number; height: number }
  image_url: string
  thumbnail_url: string
  page_url: string
  license: string
}

/**
 * 懒加载 + 内存缓存图库仓储。
 * 每个数据集仅在首次被对应工具调用时读取一次，在 Cloudflare Worker isolate 生命周期内复用。
 */
export class GalleryRepository {
  private loader: AssetLoader
  private charactersPromise?: Promise<CharacterCardRecord[]>
  private posesPromise?: Promise<PoseRecord[]>
  private costumesPromise?: Promise<CostumeRecord[]>
  private portraitsPromise?: Promise<PortraitRecord[]>
  private enCharactersPromise?: Promise<Record<string, EnCharacterTranslation>>
  private enPosesPromise?: Promise<Record<string, string>>
  private enCostumesPromise?: Promise<Record<string, string>>
  private enTermsPromise?: Promise<Record<string, string>>

  constructor(loader: AssetLoader) {
    this.loader = loader
  }

  private safeLoadOptionalJson<T>(assetPath: string, fallback: T): Promise<T> {
    return this.loader.loadJson<T>(assetPath).catch(() => fallback)
  }

  getCharacters(): Promise<CharacterCardRecord[]> {
    if (!this.charactersPromise) {
      this.charactersPromise = this.loader.loadJson<CharacterCardRecord[]>('data/character-zh.json')
    }
    return this.charactersPromise
  }

  getPoses(): Promise<PoseRecord[]> {
    if (!this.posesPromise) {
      this.posesPromise = this.loader.loadJson<PoseRecord[]>('data/pose-zh.json')
    }
    return this.posesPromise
  }

  getCostumes(): Promise<CostumeRecord[]> {
    if (!this.costumesPromise) {
      this.costumesPromise = Promise.all([
        this.loader.loadJson<CostumeRecord[]>('data/costume-zh.json'),
        this.loader.loadJson<CostumeRecord[]>('data/costume-anime-zh.json'),
        this.loader.loadJson<CostumeRecord[]>('data/costume-gia-anime-zh.json'),
        this.loader.loadJson<CostumeRecord[]>('data/costume-shisei-zh.json'),
      ]).then((parts) => parts.flat())
    }
    return this.costumesPromise
  }

  getPortraits(): Promise<PortraitRecord[]> {
    if (!this.portraitsPromise) {
      this.portraitsPromise = this.loader.loadJson<PortraitRecord[]>('data/portrait-zh.json')
    }
    return this.portraitsPromise
  }

  getEnCharacters(): Promise<Record<string, EnCharacterTranslation>> {
    if (!this.enCharactersPromise) {
      this.enCharactersPromise = this.safeLoadOptionalJson('data/i18n/en/characters.json', {})
    }
    return this.enCharactersPromise
  }

  getEnPoses(): Promise<Record<string, string>> {
    if (!this.enPosesPromise) {
      this.enPosesPromise = this.safeLoadOptionalJson('data/i18n/en/poses.json', {})
    }
    return this.enPosesPromise
  }

  getEnCostumes(): Promise<Record<string, string>> {
    if (!this.enCostumesPromise) {
      this.enCostumesPromise = this.safeLoadOptionalJson('data/i18n/en/costumes.json', {})
    }
    return this.enCostumesPromise
  }

  getEnTerms(): Promise<Record<string, string>> {
    if (!this.enTermsPromise) {
      this.enTermsPromise = this.safeLoadOptionalJson('data/i18n/en/terms.json', {})
    }
    return this.enTermsPromise
  }

  async loadLocalThumbnailBase64(rawPath: string): Promise<{ data: string; mimeType: string } | null> {
    if (!this.loader.loadAssetBytes || !isLocalAssetPath(rawPath)) return null
    const loaded = await this.loader.loadAssetBytes(rawPath.replace(/^\/+/, ''))
    if (!loaded) return null
    return {
      data: uint8ToBase64(loaded.bytes),
      mimeType: loaded.mimeType,
    }
  }

  serializeCharacter(
    item: CharacterCardRecord,
    origin: string,
    enChars: Record<string, EnCharacterTranslation>,
    enTerms: Record<string, string>,
  ): SerializedCharacter {
    const en = enChars[item.id]
    return {
      type: 'character',
      id: item.id,
      name: item.姓名,
      ...(en?.name ? { name_en: en.name } : {}),
      category: item.分类,
      ...(enTerms[item.分类] ? { category_en: enTerms[item.分类] } : {}),
      style: item.画风,
      gender: item.性别,
      age: item.年龄,
      height: item.身高,
      hair: item.发型,
      ...(en?.hair ? { hair_en: en.hair } : {}),
      title: item.标题,
      ...(en?.title ? { title_en: en.title } : {}),
      outfit_summary: item.穿搭摘要,
      ...(en?.summary ? { outfit_summary_en: en.summary } : {}),
      tags: item.标签,
      palette: item.色卡,
      dimensions: { width: item.宽, height: item.高 },
      image_url: resolvePublicUrl(origin, item.原图),
      thumbnail_url: resolvePublicUrl(origin, item.缩略图),
      page_url: `${origin.replace(/\/+$/, '')}/characters`,
      license: 'Original AI Pose Gallery character sheet (free for AI learning & creative reference)',
    }
  }

  serializePose(
    item: PoseRecord,
    origin: string,
    modeOrDepth: PoseAssetMode | boolean,
    enPoses: Record<string, string>,
    enTerms: Record<string, string>,
  ): SerializedPose {
    const mode: PoseAssetMode =
      typeof modeOrDepth === 'boolean' ? (modeOrDepth ? 'depth' : '3d') : modeOrDepth
    const model3dUrl = resolvePublicUrl(origin, item.原图)
    const model3dThumb = resolvePublicUrl(origin, item.缩略图)
    const lineartUrl = resolvePublicUrl(origin, poseLineartImagePath(item))
    const depthUrl = resolvePublicUrl(origin, poseDepthImagePath(item))
    const nameEn = enPoses[poseGroupKey(item)]
    const activeUrl = mode === 'lineart' ? lineartUrl : mode === 'depth' ? depthUrl : model3dUrl
    const activeThumb = mode === 'lineart' ? lineartUrl : mode === 'depth' ? depthUrl : model3dThumb
    return {
      type: 'pose',
      id: item.id,
      pose_number: item.姿势编号,
      system: item.体系,
      ...(enTerms[item.体系] ? { system_en: enTerms[item.体系] } : {}),
      category: item.分类,
      ...(enTerms[item.分类] ? { category_en: enTerms[item.分类] } : {}),
      name: item.姿势名称,
      ...(nameEn ? { name_en: nameEn } : {}),
      angle: item.角度,
      ...(enTerms[item.角度] ? { angle_en: enTerms[item.角度] } : {}),
      is_nsfw: isNsfwPose(item),
      mode,
      image_url: activeUrl,
      thumbnail_url: activeThumb,
      model_3d_url: model3dUrl,
      mannequin_url: model3dUrl,
      lineart_url: lineartUrl,
      depth_url: depthUrl,
      depth_thumbnail_url: depthUrl,
      page_url: `${origin.replace(/\/+$/, '')}/poses`,
      license: 'Original AI Pose Gallery 3D / Lineart / Depth pose reference (free for personal learning & AI creative reference)',
    }
  }

  serializeCostume(
    item: CostumeRecord,
    origin: string,
    enCostumes: Record<string, string>,
    enTerms: Record<string, string>,
  ): SerializedCostume {
    const attr = costumeAttribution(item)
    const tier: '现实' | '二次元' = item.一级分类 === '二次元' ? '二次元' : '现实'
    return {
      type: 'costume',
      id: item.id,
      tier,
      category: item.分类,
      ...(enTerms[item.分类] ? { category_en: enTerms[item.分类] } : {}),
      name: item.服装名称,
      ...(enCostumes[item.id] ? { name_en: enCostumes[item.id] } : {}),
      ...(item.日文名称 ? { japanese_name: item.日文名称 } : {}),
      tags: item.标签,
      english_keywords: item.关键词,
      is_nsfw: isNsfwCostume(item),
      image_url: resolvePublicUrl(origin, item.原图 || item.预览图),
      preview_url: resolvePublicUrl(origin, item.预览图 || item.原图),
      thumbnail_url: resolvePublicUrl(origin, item.缩略图),
      ...(item.views?.length
        ? {
            views: item.views.map((v) => ({
              id: v.id,
              label: v.label,
              image_url: resolvePublicUrl(origin, v.原图 || v.预览图),
              thumbnail_url: resolvePublicUrl(origin, v.缩略图),
            })),
          }
        : {}),
      source: attr.source,
      source_url: attr.source_url,
      license: attr.license,
      page_url: `${origin.replace(/\/+$/, '')}/costumes`,
    }
  }

  serializePortrait(
    item: PortraitRecord,
    origin: string,
    enTerms: Record<string, string>,
  ): SerializedPortrait {
    return {
      type: 'portrait',
      id: item.id,
      section: item.分区,
      hair_length: item.发长,
      hairstyle: item.发型名称,
      ...(enTerms[item.发型名称] ? { hairstyle_en: enTerms[item.发型名称] } : {}),
      title: item.标题,
      featured: item.精选,
      popular: item.热门,
      dimensions: { width: item.宽, height: item.高 },
      image_url: resolvePublicUrl(origin, item.原图),
      thumbnail_url: resolvePublicUrl(origin, item.缩略图),
      page_url: `${origin.replace(/\/+$/, '')}/portraits`,
      license: 'CC0 1.0 Public Domain (commercial use allowed)',
    }
  }

  async getStats(origin: string) {
    const [characters, poses, costumes, portraits] = await Promise.all([
      this.getCharacters(),
      this.getPoses(),
      this.getCostumes(),
      this.getPortraits(),
    ])
    const sfwPoses = poses.filter((p) => !isNsfwPose(p))
    const sfwCostumes = costumes.filter((c) => !isNsfwCostume(c))

    return {
      site_url: origin.replace(/\/+$/, ''),
      totals: {
        characters: characters.length,
        poses_total: poses.length,
        poses_sfw: sfwPoses.length,
        costumes_total: costumes.length,
        costumes_sfw: sfwCostumes.length,
        portraits: portraits.length,
        total_items: characters.length + poses.length + costumes.length + portraits.length,
      },
      sfw_default: true,
      character_categories: countBy(characters, (c) => c.分类),
      character_styles: countBy(characters, (c) => c.画风),
      pose_systems: countBy(poses, (p) => p.体系).map((s) => ({
        ...s,
        is_nsfw: NSFW_POSE_SYSTEMS.has(s.name),
      })),
      pose_categories_sfw: countBy(sfwPoses, (p) => p.分类),
      pose_angles: [...POSE_ANGLES],
      costume_sources: countBy(costumes, (c) => c.source || 'gia-real'),
      costume_categories_sfw: countBy(sfwCostumes, (c) => c.分类),
      portrait_lengths: countBy(portraits, (p) => p.发长),
      portrait_hairstyles: countBy(portraits, (p) => p.发型名称),
    }
  }

  async searchCharacters(
    args: {
      query?: string
      category?: string
      style?: string
      gender?: string
      random?: boolean
      limit?: number
      offset?: number
    },
    origin: string,
  ) {
    const [characters, enChars, enTerms] = await Promise.all([
      this.getCharacters(),
      this.getEnCharacters(),
      this.getEnTerms(),
    ])
    const tokens = tokenizeQuery(args.query)
    const catFilter = args.category?.trim().toLowerCase()
    const styleFilter = args.style?.trim().toLowerCase()
    const genderFilter = args.gender?.trim().toLowerCase()

    const matched = characters.filter((item) => {
      if (catFilter) {
        const enCat = (enTerms[item.分类] || '').toLowerCase()
        if (item.分类.toLowerCase() !== catFilter && !enCat.includes(catFilter)) return false
      }
      if (styleFilter) {
        const isAnime = item.画风 === '二次元'
        if (
          styleFilter === 'anime' || styleFilter === '二次元'
            ? !isAnime
            : styleFilter === 'realistic' || styleFilter === 'photorealistic' || styleFilter === '写实'
              ? isAnime
              : item.画风.toLowerCase() !== styleFilter
        ) {
          return false
        }
      }
      if (genderFilter) {
        const isMale = item.性别 === '男'
        if (
          genderFilter === 'male' || genderFilter === '男'
            ? !isMale
            : genderFilter === 'female' || genderFilter === '女'
              ? isMale
              : item.性别.toLowerCase() !== genderFilter
        ) {
          return false
        }
      }
      if (tokens.length) {
        const en = enChars[item.id]
        const enCat = enTerms[item.分类] || ''
        const haystack = [
          item.检索,
          en?.name || '',
          en?.title || '',
          en?.hair || '',
          en?.summary || '',
          enCat,
        ].join(' ')
        if (!matchesAllTokens(haystack, tokens)) return false
      }
      return true
    })

    const limit = clampLimit(args.limit, 6, 20)
    const offset = clampOffset(args.offset)
    const slice = args.random ? sampleArray(matched, limit) : matched.slice(offset, offset + limit)

    return {
      total_matched: matched.length,
      returned: slice.length,
      offset: args.random ? 0 : offset,
      items: slice.map((item) => this.serializeCharacter(item, origin, enChars, enTerms)),
      raw: slice,
    }
  }

  async searchPoses(
    args: {
      query?: string
      system?: string
      category?: string
      angle?: string
      mode?: PoseAssetMode
      use_depth?: boolean
      include_nsfw?: boolean
      random?: boolean
      limit?: number
      offset?: number
    },
    origin: string,
  ) {
    const [poses, enPoses, enTerms] = await Promise.all([
      this.getPoses(),
      this.getEnPoses(),
      this.getEnTerms(),
    ])
    const tokens = tokenizeQuery(args.query)
    const includeNsfw = Boolean(args.include_nsfw)
    const sysFilter = args.system?.trim().toLowerCase()
    const catFilter = args.category?.trim().toLowerCase()
    const angleFilter = args.angle?.trim().toLowerCase()
    const mode = resolvePoseMode(args.mode, args.use_depth)

    const matched = poses.filter((item) => {
      if (!includeNsfw && isNsfwPose(item)) return false
      if (sysFilter) {
        const enSys = (enTerms[item.体系] || '').toLowerCase()
        if (!item.体系.toLowerCase().includes(sysFilter) && !enSys.includes(sysFilter)) return false
      }
      if (catFilter) {
        const enCat = (enTerms[item.分类] || '').toLowerCase()
        if (!item.分类.toLowerCase().includes(catFilter) && !enCat.includes(catFilter)) return false
      }
      if (angleFilter) {
        const enAng = (enTerms[item.角度] || '').toLowerCase()
        if (item.角度.toLowerCase() !== angleFilter && !enAng.includes(angleFilter)) return false
      }
      if (tokens.length) {
        const haystack = [
          item.检索,
          enPoses[poseGroupKey(item)] || '',
          enTerms[item.体系] || '',
          enTerms[item.分类] || '',
          enTerms[item.角度] || '',
        ].join(' ')
        if (!matchesAllTokens(haystack, tokens)) return false
      }
      return true
    })

    const limit = clampLimit(args.limit, 6, 20)
    const offset = clampOffset(args.offset)
    const slice = args.random ? sampleArray(matched, limit) : matched.slice(offset, offset + limit)

    return {
      total_matched: matched.length,
      returned: slice.length,
      offset: args.random ? 0 : offset,
      sfw_filtered: !includeNsfw,
      items: slice.map((item) => this.serializePose(item, origin, mode, enPoses, enTerms)),
      raw: slice,
    }
  }

  async searchCostumes(
    args: {
      query?: string
      tier?: string
      source?: string
      category?: string
      include_nsfw?: boolean
      random?: boolean
      limit?: number
      offset?: number
    },
    origin: string,
  ) {
    const [costumes, enCostumes, enTerms] = await Promise.all([
      this.getCostumes(),
      this.getEnCostumes(),
      this.getEnTerms(),
    ])
    const tokens = tokenizeQuery(args.query)
    const includeNsfw = Boolean(args.include_nsfw)
    const tierFilter = args.tier?.trim().toLowerCase()
    const sourceFilter = args.source?.trim().toLowerCase()
    const catFilter = args.category?.trim().toLowerCase()

    const matched = costumes.filter((item) => {
      if (!includeNsfw && isNsfwCostume(item)) return false
      if (tierFilter) {
        const isAnime = item.一级分类 === '二次元'
        if (
          tierFilter === 'anime' || tierFilter === '二次元'
            ? !isAnime
            : tierFilter === 'real' || tierFilter === 'realistic' || tierFilter === '现实'
              ? isAnime
              : false
        ) {
          return false
        }
      }
      if (sourceFilter) {
        const src = (item.source || 'gia-real').toLowerCase()
        if (src !== sourceFilter && !(sourceFilter === 'gia' && src === 'gia-real')) return false
      }
      if (catFilter) {
        const enCat = (enTerms[item.分类] || '').toLowerCase()
        if (!item.分类.toLowerCase().includes(catFilter) && !enCat.includes(catFilter)) return false
      }
      if (tokens.length) {
        const haystack = [
          item.检索,
          item.关键词,
          enCostumes[item.id] || '',
          enTerms[item.分类] || '',
        ].join(' ')
        if (!matchesAllTokens(haystack, tokens)) return false
      }
      return true
    })

    const limit = clampLimit(args.limit, 6, 20)
    const offset = clampOffset(args.offset)
    const slice = args.random ? sampleArray(matched, limit) : matched.slice(offset, offset + limit)

    return {
      total_matched: matched.length,
      returned: slice.length,
      offset: args.random ? 0 : offset,
      sfw_filtered: !includeNsfw,
      items: slice.map((item) => this.serializeCostume(item, origin, enCostumes, enTerms)),
      raw: slice,
    }
  }

  async searchPortraits(
    args: {
      query?: string
      hairstyle?: string
      hair_length?: string
      featured_only?: boolean
      popular_only?: boolean
      random?: boolean
      limit?: number
      offset?: number
    },
    origin: string,
  ) {
    const [portraits, enTerms] = await Promise.all([this.getPortraits(), this.getEnTerms()])
    const tokens = tokenizeQuery(args.query)
    const hairFilter = args.hairstyle?.trim().toLowerCase()
    const lenFilter = args.hair_length?.trim().toLowerCase()

    const matched = portraits.filter((item) => {
      if (args.featured_only && !item.精选) return false
      if (args.popular_only && !item.热门) return false
      if (hairFilter) {
        const enHair = (enTerms[item.发型名称] || '').toLowerCase()
        if (!item.发型名称.toLowerCase().includes(hairFilter) && !enHair.includes(hairFilter)) return false
      }
      if (lenFilter) {
        const enLen = (enTerms[item.发长] || '').toLowerCase()
        if (!item.发长.toLowerCase().includes(lenFilter) && !enLen.includes(lenFilter)) return false
      }
      if (tokens.length) {
        const haystack = [
          item.检索,
          enTerms[item.发型名称] || '',
          enTerms[item.发长] || '',
          enTerms[item.分区] || '',
        ].join(' ')
        if (!matchesAllTokens(haystack, tokens)) return false
      }
      return true
    })

    const limit = clampLimit(args.limit, 6, 20)
    const offset = clampOffset(args.offset)
    const slice = args.random ? sampleArray(matched, limit) : matched.slice(offset, offset + limit)

    return {
      total_matched: matched.length,
      returned: slice.length,
      offset: args.random ? 0 : offset,
      items: slice.map((item) => this.serializePortrait(item, origin, enTerms)),
      raw: slice,
    }
  }

  async getItemDetail(
    type: GalleryItemType,
    id: string,
    origin: string,
    modeOrDepth: PoseAssetMode | boolean = '3d',
  ) {
    const targetId = id.trim()
    const poseMode: PoseAssetMode =
      typeof modeOrDepth === 'boolean' ? (modeOrDepth ? 'depth' : '3d') : modeOrDepth
    if (type === 'character') {
      const [list, enChars, enTerms] = await Promise.all([
        this.getCharacters(),
        this.getEnCharacters(),
        this.getEnTerms(),
      ])
      const found = list.find((x) => x.id === targetId)
      if (!found) return null
      return {
        item: this.serializeCharacter(found, origin, enChars, enTerms),
        localThumbPath: found.缩略图,
      }
    }
    if (type === 'pose') {
      const [list, enPoses, enTerms] = await Promise.all([
        this.getPoses(),
        this.getEnPoses(),
        this.getEnTerms(),
      ])
      const found = list.find((x) => x.id === targetId)
      if (!found) return null
      const siblings = list
        .filter((x) => x.体系 === found.体系 && x.姿势编号 === found.姿势编号)
        .map((x) => ({
          id: x.id,
          angle: x.角度,
          model_3d_url: resolvePublicUrl(origin, x.原图),
          mannequin_url: resolvePublicUrl(origin, x.原图),
          lineart_url: resolvePublicUrl(origin, poseLineartImagePath(x)),
          depth_url: resolvePublicUrl(origin, poseDepthImagePath(x)),
        }))
      const thumbPath = poseAssetPathForMode(found, poseMode, true)
      return {
        item: {
          ...this.serializePose(found, origin, poseMode, enPoses, enTerms),
          all_angles: siblings,
        },
        localThumbPath: thumbPath,
      }
    }
    if (type === 'costume') {
      const [list, enCostumes, enTerms] = await Promise.all([
        this.getCostumes(),
        this.getEnCostumes(),
        this.getEnTerms(),
      ])
      const found = list.find((x) => x.id === targetId)
      if (!found) return null
      return {
        item: this.serializeCostume(found, origin, enCostumes, enTerms),
        localThumbPath: found.缩略图,
      }
    }
    const [list, enTerms] = await Promise.all([this.getPortraits(), this.getEnTerms()])
    const found = list.find((x) => x.id === targetId)
    if (!found) return null
    return {
      item: this.serializePortrait(found, origin, enTerms),
      localThumbPath: found.缩略图,
    }
  }
}

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}
