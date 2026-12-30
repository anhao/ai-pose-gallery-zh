import type { PoseItem } from '@/types/gallery'

/**
 * 姿势展示编码（issue #92）：分区前缀 - 原编号 - 视角后缀，如 XG-P001-YS。
 * 原编号 P001 在四个分区之间重复，展示编码靠前后缀做到全站唯一，
 * 同时保留旧编号，旧记录只记 P001 也能对上。
 */
export const POSE_SYSTEM_PREFIX: Record<string, string> = {
  '全身单人・标准系': 'BZ',
  '上半身单人': 'SB',
  '全身单人・性感系': 'XG',
  '双人缠绵': 'SR',
}

/** 完整 ID 前缀兜底（体系名对不上时用） */
const ID_PREFIX_TO_CODE: Record<string, string> = {
  full_single: 'BZ',
  upper80v2: 'SB',
  full_sexy: 'XG',
  pair60: 'SR',
}

export const POSE_ANGLE_SUFFIX: Record<string, string> = {
  '正面': 'ZM',
  '俯视': 'FS',
  '仰视': 'YS',
  '侧面': 'CM',
  '斜侧': 'XC',
}

export const POSE_ANGLE_ORDER = ['正面', '俯视', '仰视', '侧面', '斜侧'] as const

export function poseSystemPrefix(item: Pick<PoseItem, '体系' | 'id'>): string | null {
  if (POSE_SYSTEM_PREFIX[item.体系]) return POSE_SYSTEM_PREFIX[item.体系]
  for (const [idPrefix, code] of Object.entries(ID_PREFIX_TO_CODE)) {
    if (item.id.startsWith(`${idPrefix}_`)) return code
  }
  return null
}

/** 三段展示编码；未知体系/视角时退回完整 ID，保证仍然唯一。 */
export function poseCode(item: Pick<PoseItem, '体系' | 'id' | '姿势编号' | '角度'>): string {
  const prefix = poseSystemPrefix(item)
  const suffix = POSE_ANGLE_SUFFIX[item.角度]
  if (!prefix || !suffix || !item.姿势编号) return item.id
  return `${prefix}-${item.姿势编号}-${suffix}`
}

/** 同一姿势全部视角的编码，按固定视角顺序，每行一个时直接 join('\n')。 */
export function poseCodesAllAngles(items: PoseItem[]): string[] {
  const byAngle = new Map(items.map((it) => [it.角度, it]))
  return POSE_ANGLE_ORDER.map((ang) => byAngle.get(ang))
    .filter((it): it is PoseItem => Boolean(it))
    .map(poseCode)
}

const CODE_RE = /^(BZ|SB|XG|SR)-?(P\d+)-?(ZM|FS|YS|CM|XC)$/i

/** 解析三段编码（大小写不敏感、可省连字符），解析不出返回 null。 */
export function parsePoseCode(query: string): { prefix: string; number: string; suffix: string } | null {
  const m = query.trim().match(CODE_RE)
  if (!m) return null
  return { prefix: m[1].toUpperCase(), number: m[2].toUpperCase(), suffix: m[3].toUpperCase() }
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[-_\s]/g, '')
}

/**
 * 搜索匹配：大小写不敏感。
 * - 新编码 xg-p001-ys（可省连字符）精确命中对应视角；
 * - 旧编号 P001 命中四个分区的同号姿势；
 * - 完整 ID full_sexy_P001_low 命中对应单张；
 * - 其余文本按名称/分类/体系子串匹配（由调用方传入 extraText）。
 */
export function matchesPoseQuery(item: PoseItem, query: string, extraText = ''): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const parsed = parsePoseCode(q)
  if (parsed) return poseCode(item) === `${parsed.prefix}-${parsed.number}-${parsed.suffix}`
  const haystack = normalize(
    `${item.姿势名称} ${item.id} ${item.分类} ${item.姿势编号} ${item.体系} ${poseCode(item)} ${extraText}`,
  )
  return haystack.includes(normalize(q))
}

/** 查询是否精确命中某张的展示编码或完整 ID（用于高亮/切视角）。 */
export function isExactPoseMatch(item: PoseItem, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return false
  if (item.id.toLowerCase() === q) return true
  const parsed = parsePoseCode(q)
  return Boolean(parsed) && poseCode(item) === `${parsed!.prefix}-${parsed!.number}-${parsed!.suffix}`
}

/* ---------------- 购物车（多姿势清单）纯逻辑 ---------------- */

/** 加入购物车：同编码已存在则不重复加入，返回原数组引用表示未变化。 */
export function addToPoseCart(cart: PoseItem[], item: PoseItem): PoseItem[] {
  if (cart.some((x) => x.id === item.id)) return cart
  return [...cart, item]
}

export function removeFromPoseCart(cart: PoseItem[], id: string): PoseItem[] {
  return cart.filter((x) => x.id !== id)
}

/** 拖动排序：把 from 处条目移到 to 处。 */
export function moveInPoseCart(cart: PoseItem[], from: number, to: number): PoseItem[] {
  if (from === to || from < 0 || to < 0 || from >= cart.length || to >= cart.length) return cart
  const next = [...cart]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/** 一键复制全部编码的文本：每行一个。 */
export function poseCartCopyText(cart: PoseItem[]): string {
  return cart.map(poseCode).join('\n')
}
