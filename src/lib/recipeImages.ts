import type { CharacterCardItem, CostumeItem, PortraitItem, PoseItem, PoseRenderMode, RecipeState } from '@/types/gallery'

export function referenceImageUrl(src: string): string {
  return /^(data:|blob:|https?:\/\/|\/)/i.test(src) ? src : `/${src}`
}

export function getPoseMode(pose?: PoseItem | null, fallback: PoseRenderMode = '3d'): PoseRenderMode {
  if (!pose || pose.source === 'upload') return '3d'
  if (pose.poseMode === '3d' || pose.poseMode === 'lineart' || pose.poseMode === 'depth') return pose.poseMode
  if (pose.useDepth) return 'depth'
  return fallback
}

function normalizeMode(pose: PoseItem, mode?: PoseRenderMode | boolean): PoseRenderMode {
  if (typeof mode === 'boolean') return mode ? 'depth' : '3d'
  if (mode === '3d' || mode === 'lineart' || mode === 'depth') return mode
  return getPoseMode(pose)
}

function derivePoseVariant(raw: string, variantDir: 'img/lineart/' | 'img/depth/'): string {
  const clean = raw.replace(/^\/+/, '')
  if (clean.startsWith(variantDir)) return clean
  if (clean.startsWith('img/')) {
    return `${variantDir}${clean.slice('img/'.length).replace(/\.(png|jpe?g)$/i, '.webp')}`
  }
  if (clean.startsWith('thumbs/')) {
    return `${variantDir}${clean.slice('thumbs/'.length).replace(/\.(jpe?g|png)$/i, '.webp')}`
  }
  return raw
}

export function poseThumbPath(pose: PoseItem, mode?: PoseRenderMode | boolean): string {
  const raw = pose.缩略图
  const resolved = normalizeMode(pose, mode)
  if (pose.source === 'upload' || resolved === '3d' || /^(data:|blob:|https?:\/\/)/i.test(raw)) return raw
  if (resolved === 'lineart') return pose.线稿图 || derivePoseVariant(pose.原图 || raw, 'img/lineart/')
  return pose.深度图 || derivePoseVariant(pose.原图 || raw, 'img/depth/')
}

export function poseImagePath(pose: PoseItem, mode?: PoseRenderMode | boolean): string {
  const raw = pose.原图 || pose.缩略图
  const resolved = normalizeMode(pose, mode)
  if (pose.source === 'upload' || resolved === '3d' || /^(data:|blob:|https?:\/\/)/i.test(raw)) return raw
  if (resolved === 'lineart') return pose.线稿图 || derivePoseVariant(raw, 'img/lineart/')
  return pose.深度图 || derivePoseVariant(raw, 'img/depth/')
}

export function uploadedReferences(name: string, url: string, width: number, height: number, bytes: number) {
  const base = { id: crypto.randomUUID(), source: 'upload' as const, 原图: url, 缩略图: url, 检索: name }
  const portrait: PortraitItem = {
    ...base, 分区: '上传', 发长: '', 发型名称: name, 标题: name,
    宽: width, 高: height, 字节数: bytes, 精选: false, 热门: false,
  }
  const costume: CostumeItem = {
    ...base, 分类: '上传', 服装名称: name, 标签: [], 关键词: '', 预览图: url,
  }
  const pose: PoseItem = {
    ...base, 体系: '上传', 姿势编号: '', 分类: '上传', 姿势名称: name, 角度: '',
  }
  const character: CharacterCardItem = {
    ...base, 姓名: name, 性别: '', 年龄: '', 身高: '', 画风: '自定义', 分类: '上传',
    发型: '', 标题: name, 标签: [], 穿搭摘要: '', 色卡: [], 宽: width, 高: height, 字节数: bytes,
  }
  return { portrait, costume, pose, character }
}

export function recipeBackup(recipe: RecipeState): RecipeState {
  return {
    mode: recipe.mode,
    character: recipe.character?.source === 'upload' ? null : (recipe.character ?? null),
    portrait: recipe.portrait?.source === 'upload' ? null : recipe.portrait,
    costume: recipe.costume?.source === 'upload' ? null : recipe.costume,
    pose: recipe.pose?.source === 'upload' ? null : recipe.pose,
    extraImages: [],
    workflowImages: {},
  }
}
