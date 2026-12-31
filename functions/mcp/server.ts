import {
  GalleryRepository,
  isNsfwCostume,
  isNsfwPose,
  poseDepthImagePath,
  poseDepthThumbPath,
  poseGroupKey,
  resolvePublicUrl,
} from './galleryStore.ts'
import {
  buildMcpCharacterSheetPrompt,
  buildMcpRecipePrompt,
  RECIPE_STYLE_PRESETS,
  SHEET_TEMPLATES,
  type SheetPromptInput,
  type SheetTemplateId,
} from './prompts.ts'
import type {
  CharacterCardRecord,
  CostumeRecord,
  EnCharacterTranslation,
  GalleryItemType,
  PortraitRecord,
  PoseRecord,
} from './types.ts'

export const MCP_SERVER_INFO = {
  name: 'ai-pose-gallery-mcp',
  title: 'AI Pose & Character Gallery MCP',
  version: '1.0.0',
} as const

export const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
] as const

const DEFAULT_PROTOCOL_VERSION = '2025-03-26'
const MAX_MCP_BODY_BYTES = 256 * 1024
const MAX_PREVIEW_IMAGES_PER_CALL = 4

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

const SERVER_INSTRUCTIONS = [
  'AI Pose & Character Gallery provides 7,162+ curated AI art reference assets: 1,000 original 3:2 character sheets, 1,439 multi-angle 3D poses (both mannequin and depth maps), 3,224 realistic & anime costumes, and 1,499 CC0 portrait hairstyles.',
  'Workflow tips:',
  '1) Call get_gallery_stats first if you need exact category, style, source, or hairstyle filter values.',
  '2) Use search_characters / search_poses / search_costumes / search_portraits (supports both Chinese and English queries). SFW safe mode is enabled by default.',
  '3) Pass include_preview=true (or get_item_detail with include_image=true) when you want to visually inspect WebP thumbnails directly.',
  '4) Use compose_character_recipe to assemble ordered high-res reference image URLs and a ready-to-use multi-image generation prompt, or build_character_sheet_prompt to craft a 2K character turnaround prompt.',
].join('\n')

interface JsonRpcRequest {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

interface JsonRpcResponse {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: {
    code: number
    message: string
    data?: unknown
  }
}

type ToolContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }

interface ToolDefinition {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
  annotations: typeof READ_ONLY_ANNOTATIONS
}

export const MCP_TOOLS: ToolDefinition[] = [
  {
    name: 'get_gallery_stats',
    title: 'Get Gallery Stats & Categories',
    description:
      'Return total asset counts and the complete taxonomy (13 character card categories, pose systems/categories/angles, costume sources/categories, and 51 portrait hairstyles). Call this to discover valid filter values.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'search_characters',
    title: 'Search Original Character Cards',
    description:
      'Search 1,000 original 3:2 character turnaround & outfit breakdown sheets (Chinese or English keywords). Supports category, art style, gender filtering, random sampling, and optional thumbnail previews.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords in Chinese or English (e.g. "旗袍", "swimsuit white", "JK", "cyberpunk").',
        },
        category: {
          type: 'string',
          description: 'Category name in Chinese or English (e.g. "纯欲辣妹", "泳装度假", "国风雅韵", "甜美少女").',
        },
        style: {
          type: 'string',
          enum: ['写实', '二次元', 'realistic', 'anime'],
          description: 'Filter by art style (photorealistic or anime illustration).',
        },
        gender: {
          type: 'string',
          enum: ['女', '男', 'female', 'male'],
          description: 'Filter by character gender.',
        },
        random: {
          type: 'boolean',
          description: 'If true, return random matching cards instead of sequential order.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 6,
          description: 'Number of results to return (default 6, max 20).',
        },
        offset: {
          type: 'integer',
          minimum: 0,
          default: 0,
          description: 'Pagination offset (ignored when random=true).',
        },
        include_preview: {
          type: 'boolean',
          default: false,
          description: 'If true, attach WebP thumbnail image blocks (up to 4) for visual inspection.',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'search_poses',
    title: 'Search Multi-Angle Poses',
    description:
      'Search 1,439 multi-angle 3D pose references (both 3D mannequin and Depth Map URLs). SFW safe mode is ON by default (hides 18+ sexy/couple systems unless include_nsfw=true).',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keywords in Chinese or English (e.g. "坐姿", "sitting", "standing back", "P001").',
        },
        system: {
          type: 'string',
          description: 'Pose system (e.g. "全身单人・标准系", "上半身单人").',
        },
        category: {
          type: 'string',
          description: 'Pose category (e.g. "站姿", "坐姿", "前倾", "回头").',
        },
        angle: {
          type: 'string',
          enum: ['正面', '斜侧', '侧面', '俯视', '仰视', 'front', 'three-quarter', 'side', 'high', 'low'],
          description: 'Camera angle filter.',
        },
        use_depth: {
          type: 'boolean',
          default: false,
          description: 'If true, set primary image_url to the Depth Map (ideal for ControlNet Depth). Both mannequin_url and depth_url are always included.',
        },
        include_nsfw: {
          type: 'boolean',
          default: false,
          description: 'Set true only for lawful 18+ adult art reference (disabled by default).',
        },
        random: {
          type: 'boolean',
          description: 'Return random matching poses.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 6,
        },
        offset: {
          type: 'integer',
          minimum: 0,
          default: 0,
        },
        include_preview: {
          type: 'boolean',
          default: false,
          description: 'If true, attach up to 4 thumbnail image blocks for visual inspection.',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'search_costumes',
    title: 'Search Outfits & Costumes',
    description:
      'Search 3,224 realistic and anime costume references (gia-real, shisei Chinese dynasties, gia-anime, charadb) with English prompt keywords and source attribution. SFW safe mode is ON by default.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keywords in Chinese or English (e.g. "denim jacket", "汉服", "sailor", "tweed", "dress").',
        },
        tier: {
          type: 'string',
          enum: ['现实', '二次元', 'realistic', 'anime'],
          description: 'Filter by realistic or anime outfits.',
        },
        source: {
          type: 'string',
          enum: ['gia-real', 'gia-anime', 'shisei', 'charadb'],
          description: 'Filter by specific costume dataset source.',
        },
        category: {
          type: 'string',
          description: 'Category name (e.g. "春季穿搭", "中国历代", "制服与校园风").',
        },
        include_nsfw: {
          type: 'boolean',
          default: false,
          description: 'Include adult lingerie/sexy categories (false by default).',
        },
        random: {
          type: 'boolean',
          description: 'Return random matching outfits.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 6,
        },
        offset: {
          type: 'integer',
          minimum: 0,
          default: 0,
        },
        include_preview: {
          type: 'boolean',
          default: false,
          description: 'If true, attach up to 4 local thumbnail image blocks (external CDN costumes provide URLs only).',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'search_portraits',
    title: 'Search CC0 Portrait Hairstyles',
    description:
      'Search 1,499 CC0 1.0 public-domain portrait & hairstyle references across 51 hairstyles and lengths.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search hairstyle, hair length, or ID in Chinese or English (e.g. "波波头", "wolf cut", "短发", "long").',
        },
        hairstyle: {
          type: 'string',
          description: 'Hairstyle name filter.',
        },
        hair_length: {
          type: 'string',
          description: 'Hair length filter (e.g. "短发", "中长发", "长发").',
        },
        featured_only: {
          type: 'boolean',
          default: false,
        },
        popular_only: {
          type: 'boolean',
          default: false,
        },
        random: {
          type: 'boolean',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 6,
        },
        offset: {
          type: 'integer',
          minimum: 0,
          default: 0,
        },
        include_preview: {
          type: 'boolean',
          default: false,
          description: 'If true, attach up to 4 WebP thumbnail image blocks.',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'get_item_detail',
    title: 'Get Single Asset Detail & Preview',
    description:
      'Fetch complete metadata, all available camera angles/views, high-resolution URLs, and optional visual preview image for one specific character card, pose, costume, or portrait by ID.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['character', 'pose', 'costume', 'portrait'],
          description: 'Asset gallery type.',
        },
        id: {
          type: 'string',
          description: 'Exact asset ID (e.g. "char_001", "full_single_P001_front", "SPR-0001", "f71f980dde3").',
        },
        use_depth: {
          type: 'boolean',
          default: false,
          description: 'For poses: preview and prioritize Depth Map instead of 3D mannequin.',
        },
        include_image: {
          type: 'boolean',
          default: true,
          description: 'If true (default), attach the local WebP thumbnail as a visual image content block.',
        },
      },
      required: ['type', 'id'],
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'compose_character_recipe',
    title: 'Compose Character + Outfit + Pose Recipe',
    description:
      'Assemble ordered high-res reference image URLs and a production-tested multi-image AI generation prompt for GPT Image, Gemini, Qwen-Image, Seedream, or ComfyUI. Supports Character Sheet Mode (character_id + pose_id + optional costume swap) and Mix Mode (portrait_id + costume_id + pose_id), or random=true.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['character', 'mix'],
          description: 'Recipe mode when using random=true ("character" picks character card + pose; "mix" picks portrait + costume + pose). Auto-inferred when IDs are provided.',
        },
        character_id: {
          type: 'string',
          description: 'Character card ID (e.g. "char_001"). Takes precedence over portrait_id.',
        },
        portrait_id: {
          type: 'string',
          description: 'Portrait ID for Mix Mode (e.g. "f71f980dde3").',
        },
        costume_id: {
          type: 'string',
          description: 'Costume ID (optional outfit override in Character Mode, or outfit slot in Mix Mode).',
        },
        pose_id: {
          type: 'string',
          description: 'Pose ID (e.g. "full_single_P001_front").',
        },
        use_depth: {
          type: 'boolean',
          default: false,
          description: 'Use Depth Map URL instead of 3D mannequin URL for the pose reference.',
        },
        style_preset: {
          type: 'string',
          enum: Object.keys(RECIPE_STYLE_PRESETS),
          default: 'realistic',
          description: 'Visual rendering style preset.',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'en'],
          default: 'zh',
          description: 'Output prompt language ("zh" or "en").',
        },
        random: {
          type: 'boolean',
          default: false,
          description: 'Automatically fill missing recipe slots randomly from the SFW gallery.',
        },
        include_nsfw: {
          type: 'boolean',
          default: false,
          description: 'Allow NSFW poses/costumes when random=true (false by default).',
        },
        include_preview: {
          type: 'boolean',
          default: false,
          description: 'Attach WebP thumbnail previews of the selected local reference images.',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
  {
    name: 'build_character_sheet_prompt',
    title: 'Build 2K Character Sheet Prompt',
    description:
      'Generate a structured 2K multi-view character reference sheet prompt using 4 studio templates (outfit 3:2, lineup 16:9, studio 3:2, classic 4:3) in Chinese or English. Optionally seed from an existing character_id.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['outfit', 'lineup', 'studio', 'classic'],
          default: 'outfit',
          description: 'Sheet layout template: outfit (3:2 3-view + ghost-mannequin breakdown), lineup (16:9 6-panel zero text), studio (3:2 4-panel gray zero text), classic (4:3 profile + 3-view + details).',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'en'],
          default: 'zh',
        },
        style: {
          type: 'string',
          enum: ['写实', '二次元', 'realistic', 'anime'],
          default: '写实',
        },
        base_character_id: {
          type: 'string',
          description: 'Optional character card ID from the gallery to prefill appearance, outfit, hair, height, and palette.',
        },
        name: { type: 'string' },
        gender: { type: 'string', enum: ['女', '男', 'female', 'male'] },
        age: { type: 'string' },
        height: { type: 'string' },
        body_type: { type: 'string' },
        appearance: { type: 'string' },
        outfit: { type: 'string' },
        modules: {
          type: 'array',
          items: { type: 'string' },
          description: 'Right-side breakdown module titles (used for template="outfit").',
        },
        palette: {
          type: 'array',
          items: { type: 'string' },
          description: '5-swatch color palette reference (used for template="outfit").',
        },
        region: { type: 'string' },
        occupation: { type: 'string' },
        hobbies: { type: 'string' },
        personality: { type: 'string' },
        notes: { type: 'string' },
        reference_count: {
          type: 'integer',
          minimum: 0,
          maximum: 4,
          default: 0,
          description: 'Number of reference images the caller will pass to the image model (0 = pure text-to-sheet).',
        },
      },
      additionalProperties: false,
    },
    annotations: READ_ONLY_ANNOTATIONS,
  },
]

const MCP_RESOURCES = [
  {
    uri: 'gallery://stats',
    name: 'gallery-stats',
    title: 'Gallery Statistics & Overview',
    description: 'Counts and high-level taxonomy across all 4 reference galleries (characters, poses, costumes, portraits).',
    mimeType: 'application/json',
  },
  {
    uri: 'gallery://categories',
    name: 'gallery-categories',
    title: 'Complete Category & Filter Directory',
    description: 'All character categories, pose systems/angles, costume sources/categories, and portrait hairstyles.',
    mimeType: 'application/json',
  },
  {
    uri: 'gallery://templates',
    name: 'character-sheet-templates',
    title: 'Character Sheet Layout Templates & Style Presets',
    description: 'The 4 built-in 2K character reference sheet layout templates and 10 recipe rendering style presets.',
    mimeType: 'application/json',
  },
]

const MCP_RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'gallery://item/{type}/{id}',
    name: 'gallery-item',
    title: 'Single Gallery Asset Record',
    description: 'Read JSON metadata and high-res URLs for one item (type: character | pose | costume | portrait).',
    mimeType: 'application/json',
  },
]

const MCP_PROMPTS = [
  {
    name: 'compose-character-prompt',
    title: 'Compose Character + Pose + Outfit Recipe',
    description: 'Find matching character/portrait, outfit, and pose references from AI Pose Gallery and output ready-to-generate image URLs + prompt.',
    arguments: [
      {
        name: 'scene',
        description: 'Desired character vibe, outfit, and pose (e.g. "Chinese qipao woman looking over her shoulder").',
        required: true,
      },
      {
        name: 'style',
        description: 'Style preset (realistic, fashion, film, semi_real, anime, render3d, cyberpunk).',
        required: false,
      },
      {
        name: 'prefer_character_card',
        description: 'Set "true" to start from a 1,000-card 3-view character sheet instead of separate portrait + outfit.',
        required: false,
      },
    ],
  },
  {
    name: 'design-character-sheet',
    title: 'Design Original 2K Character Reference Sheet',
    description: 'Guide creation of an original 2K 3-view character sheet prompt using the studio templates.',
    arguments: [
      {
        name: 'concept',
        description: 'Character concept and wardrobe direction (e.g. "coastal linen resort woman, photorealistic").',
        required: true,
      },
      {
        name: 'template',
        description: 'Layout template: outfit (3:2), lineup (16:9), studio (3:2), or classic (4:3).',
        required: false,
      },
      {
        name: 'lang',
        description: 'Prompt language: zh or en.',
        required: false,
      },
    ],
  },
]

function corsHeaders(protocolVersion?: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID, Authorization',
    'Access-Control-Expose-Headers': 'MCP-Protocol-Version, Mcp-Session-Id',
    'Cache-Control': 'no-store',
    ...(protocolVersion ? { 'MCP-Protocol-Version': protocolVersion } : {}),
  }
}

function negotiateProtocolVersion(requested?: unknown): string {
  if (typeof requested === 'string' && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)) {
    return requested
  }
  return DEFAULT_PROTOCOL_VERSION
}

function jsonRpcError(id: string | number | null, code: number, message: string, data?: unknown): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  }
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

function asBoolean(v: unknown): boolean | undefined {
  return typeof v === 'boolean' ? v : undefined
}

function asNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

function asStringArray(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined
  return v.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map((s) => s.trim())
}

async function appendPreviewBlocks(
  repo: GalleryRepository,
  thumbPaths: string[],
  blocks: ToolContentBlock[],
): Promise<void> {
  let attached = 0
  for (const path of thumbPaths) {
    if (attached >= MAX_PREVIEW_IMAGES_PER_CALL) break
    const img = await repo.loadLocalThumbnailBase64(path)
    if (img) {
      blocks.push({ type: 'image', data: img.data, mimeType: img.mimeType })
      attached++
    }
  }
}

async function executeTool(
  repo: GalleryRepository,
  name: string,
  args: Record<string, unknown>,
  origin: string,
): Promise<{ content: ToolContentBlock[]; isError?: boolean }> {
  if (name === 'get_gallery_stats') {
    const stats = await repo.getStats(origin)
    return {
      content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }],
    }
  }

  if (name === 'search_characters') {
    const res = await repo.searchCharacters(
      {
        query: asString(args.query),
        category: asString(args.category),
        style: asString(args.style),
        gender: asString(args.gender),
        random: asBoolean(args.random),
        limit: asNumber(args.limit),
        offset: asNumber(args.offset),
      },
      origin,
    )
    const blocks: ToolContentBlock[] = [
      {
        type: 'text',
        text: JSON.stringify(
          {
            total_matched: res.total_matched,
            returned: res.returned,
            offset: res.offset,
            items: res.items,
          },
          null,
          2,
        ),
      },
    ]
    if (asBoolean(args.include_preview)) {
      await appendPreviewBlocks(
        repo,
        res.raw.map((x) => x.缩略图),
        blocks,
      )
    }
    return { content: blocks }
  }

  if (name === 'search_poses') {
    const useDepth = Boolean(asBoolean(args.use_depth))
    const res = await repo.searchPoses(
      {
        query: asString(args.query),
        system: asString(args.system),
        category: asString(args.category),
        angle: asString(args.angle),
        use_depth: useDepth,
        include_nsfw: asBoolean(args.include_nsfw),
        random: asBoolean(args.random),
        limit: asNumber(args.limit),
        offset: asNumber(args.offset),
      },
      origin,
    )
    const blocks: ToolContentBlock[] = [
      {
        type: 'text',
        text: JSON.stringify(
          {
            total_matched: res.total_matched,
            returned: res.returned,
            offset: res.offset,
            sfw_filtered: res.sfw_filtered,
            items: res.items,
          },
          null,
          2,
        ),
      },
    ]
    if (asBoolean(args.include_preview)) {
      await appendPreviewBlocks(
        repo,
        res.raw.map((x) => (useDepth ? poseDepthThumbPath(x.缩略图) : x.缩略图)),
        blocks,
      )
    }
    return { content: blocks }
  }

  if (name === 'search_costumes') {
    const res = await repo.searchCostumes(
      {
        query: asString(args.query),
        tier: asString(args.tier),
        source: asString(args.source),
        category: asString(args.category),
        include_nsfw: asBoolean(args.include_nsfw),
        random: asBoolean(args.random),
        limit: asNumber(args.limit),
        offset: asNumber(args.offset),
      },
      origin,
    )
    const blocks: ToolContentBlock[] = [
      {
        type: 'text',
        text: JSON.stringify(
          {
            total_matched: res.total_matched,
            returned: res.returned,
            offset: res.offset,
            sfw_filtered: res.sfw_filtered,
            items: res.items,
          },
          null,
          2,
        ),
      },
    ]
    if (asBoolean(args.include_preview)) {
      await appendPreviewBlocks(
        repo,
        res.raw.map((x) => x.缩略图),
        blocks,
      )
    }
    return { content: blocks }
  }

  if (name === 'search_portraits') {
    const res = await repo.searchPortraits(
      {
        query: asString(args.query),
        hairstyle: asString(args.hairstyle),
        hair_length: asString(args.hair_length),
        featured_only: asBoolean(args.featured_only),
        popular_only: asBoolean(args.popular_only),
        random: asBoolean(args.random),
        limit: asNumber(args.limit),
        offset: asNumber(args.offset),
      },
      origin,
    )
    const blocks: ToolContentBlock[] = [
      {
        type: 'text',
        text: JSON.stringify(
          {
            total_matched: res.total_matched,
            returned: res.returned,
            offset: res.offset,
            items: res.items,
          },
          null,
          2,
        ),
      },
    ]
    if (asBoolean(args.include_preview)) {
      await appendPreviewBlocks(
        repo,
        res.raw.map((x) => x.缩略图),
        blocks,
      )
    }
    return { content: blocks }
  }

  if (name === 'get_item_detail') {
    const type = asString(args.type) as GalleryItemType | undefined
    const id = asString(args.id)
    if (!type || !['character', 'pose', 'costume', 'portrait'].includes(type) || !id) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Invalid arguments: "type" (character|pose|costume|portrait) and "id" are required.' }],
      }
    }
    const useDepth = Boolean(asBoolean(args.use_depth))
    const detail = await repo.getItemDetail(type, id, origin, useDepth)
    if (!detail) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Asset not found: ${type}/${id}` }],
      }
    }
    const blocks: ToolContentBlock[] = [{ type: 'text', text: JSON.stringify(detail.item, null, 2) }]
    const includeImage = args.include_image !== false
    if (includeImage && detail.localThumbPath) {
      await appendPreviewBlocks(repo, [detail.localThumbPath], blocks)
    }
    return { content: blocks }
  }

  if (name === 'compose_character_recipe') {
    const characterId = asString(args.character_id)
    const portraitId = asString(args.portrait_id)
    const costumeId = asString(args.costume_id)
    const poseId = asString(args.pose_id)
    const useDepth = Boolean(asBoolean(args.use_depth))
    const includeNsfw = Boolean(asBoolean(args.include_nsfw))
    const random = Boolean(asBoolean(args.random))
    const requestedMode = asString(args.mode) === 'character' ? 'character' : asString(args.mode) === 'mix' ? 'mix' : undefined
    const effectiveMode: 'character' | 'mix' =
      characterId ? 'character' : portraitId ? 'mix' : requestedMode || 'character'
    const stylePreset = asString(args.style_preset) || 'realistic'
    const lang: 'zh' | 'en' = asString(args.lang) === 'en' ? 'en' : 'zh'

    let character: CharacterCardRecord | null = null
    let portrait: PortraitRecord | null = null
    let costume: CostumeRecord | null = null
    let pose: PoseRecord | null = null

    if (characterId) {
      const list = await repo.getCharacters()
      character = list.find((c) => c.id === characterId) || null
      if (!character) {
        return { isError: true, content: [{ type: 'text', text: `Character card not found: ${characterId}` }] }
      }
    } else if (random && effectiveMode === 'character') {
      const list = await repo.getCharacters()
      character = list[Math.floor(Math.random() * list.length)] || null
    }

    if (!character) {
      if (portraitId) {
        const list = await repo.getPortraits()
        portrait = list.find((p) => p.id === portraitId) || null
        if (!portrait) {
          return { isError: true, content: [{ type: 'text', text: `Portrait not found: ${portraitId}` }] }
        }
      } else if (random && effectiveMode === 'mix') {
        const list = await repo.getPortraits()
        portrait = list[Math.floor(Math.random() * list.length)] || null
      }
    }

    if (costumeId) {
      const list = await repo.getCostumes()
      costume = list.find((c) => c.id === costumeId) || null
      if (!costume) {
        return { isError: true, content: [{ type: 'text', text: `Costume not found: ${costumeId}` }] }
      }
    } else if (random && effectiveMode === 'mix') {
      const list = (await repo.getCostumes()).filter((c) => includeNsfw || !isNsfwCostume(c))
      costume = list[Math.floor(Math.random() * list.length)] || null
    }

    if (poseId) {
      const list = await repo.getPoses()
      pose = list.find((p) => p.id === poseId) || null
      if (!pose) {
        return { isError: true, content: [{ type: 'text', text: `Pose not found: ${poseId}` }] }
      }
    } else if (random) {
      const list = (await repo.getPoses()).filter((p) => includeNsfw || !isNsfwPose(p))
      pose = list[Math.floor(Math.random() * list.length)] || null
    }

    if (!character && !portrait && !costume && !pose) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: 'Provide at least one ID (character_id, portrait_id, costume_id, or pose_id) or set random=true.',
          },
        ],
      }
    }

    const [enChars, enPoses, enCostumes, enTerms]: [
      Record<string, EnCharacterTranslation>,
      Record<string, string>,
      Record<string, string>,
      Record<string, string>,
    ] =
      lang === 'en'
        ? await Promise.all([
            repo.getEnCharacters(),
            repo.getEnPoses(),
            repo.getEnCostumes(),
            repo.getEnTerms(),
          ])
        : [{}, {}, {}, {}]

    const referenceImages: Array<{
      index: number
      role: 'character_sheet' | 'portrait' | 'costume' | 'pose'
      id: string
      label: string
      image_url: string
      thumbnail_url: string
    }> = []
    const localThumbs: string[] = []

    if (character) {
      const enChar = lang === 'en' ? enChars[character.id] : undefined
      referenceImages.push({
        index: referenceImages.length + 1,
        role: 'character_sheet',
        id: character.id,
        label:
          lang === 'en'
            ? `${enChar?.name || character.姓名} · ${enChar?.title || character.标题}`
            : `${character.姓名} · ${character.标题}`,
        image_url: resolvePublicUrl(origin, character.原图),
        thumbnail_url: resolvePublicUrl(origin, character.缩略图),
      })
      localThumbs.push(character.缩略图)
    }
    if (portrait) {
      referenceImages.push({
        index: referenceImages.length + 1,
        role: 'portrait',
        id: portrait.id,
        label: lang === 'en' ? enTerms[portrait.标题] || enTerms[portrait.发型名称] || portrait.标题 : portrait.标题,
        image_url: resolvePublicUrl(origin, portrait.原图),
        thumbnail_url: resolvePublicUrl(origin, portrait.缩略图),
      })
      localThumbs.push(portrait.缩略图)
    }
    if (costume) {
      referenceImages.push({
        index: referenceImages.length + 1,
        role: 'costume',
        id: costume.id,
        label: lang === 'en' ? enCostumes[costume.id] || costume.关键词 || costume.服装名称 : costume.服装名称,
        image_url: resolvePublicUrl(origin, costume.预览图 || costume.原图),
        thumbnail_url: resolvePublicUrl(origin, costume.缩略图),
      })
      localThumbs.push(costume.缩略图)
    }
    if (pose) {
      const poseLabelName = lang === 'en' ? enPoses[poseGroupKey(pose)] || pose.姿势名称 : pose.姿势名称
      const poseLabelAngle = lang === 'en' ? enTerms[pose.角度] || pose.角度 : pose.角度
      referenceImages.push({
        index: referenceImages.length + 1,
        role: 'pose',
        id: pose.id,
        label: `${poseLabelName} (${poseLabelAngle}${useDepth ? ' · Depth' : ''})`,
        image_url: resolvePublicUrl(origin, useDepth ? poseDepthImagePath(pose.原图) : pose.原图),
        thumbnail_url: resolvePublicUrl(origin, useDepth ? poseDepthThumbPath(pose.缩略图) : pose.缩略图),
      })
      localThumbs.push(useDepth ? poseDepthThumbPath(pose.缩略图) : pose.缩略图)
    }

    const prompt = buildMcpRecipePrompt({
      character,
      portrait,
      costume,
      pose,
      stylePreset,
      lang,
      enLabels:
        lang === 'en'
          ? {
              characters: enChars,
              poses: enPoses,
              costumes: enCostumes,
              terms: enTerms,
            }
          : undefined,
    })

    const payload = {
      mode: character ? 'character' : 'mix',
      style_preset: stylePreset,
      lang,
      studio_url: `${origin.replace(/\/+$/, '')}/studio`,
      reference_images: referenceImages,
      prompt,
    }
    const blocks: ToolContentBlock[] = [{ type: 'text', text: JSON.stringify(payload, null, 2) }]
    if (asBoolean(args.include_preview)) {
      await appendPreviewBlocks(repo, localThumbs, blocks)
    }
    return { content: blocks }
  }

  if (name === 'build_character_sheet_prompt') {
    const lang: 'zh' | 'en' = asString(args.lang) === 'en' ? 'en' : 'zh'
    const baseId = asString(args.base_character_id)
    let seeded: Partial<SheetPromptInput> = {}
    if (baseId) {
      const [list, enChars, enTerms]: [
        CharacterCardRecord[],
        Record<string, EnCharacterTranslation>,
        Record<string, string>,
      ] = await Promise.all([
        repo.getCharacters(),
        lang === 'en' ? repo.getEnCharacters() : Promise.resolve({} as Record<string, EnCharacterTranslation>),
        lang === 'en' ? repo.getEnTerms() : Promise.resolve({} as Record<string, string>),
      ])
      const found = list.find((c) => c.id === baseId)
      if (!found) {
        return { isError: true, content: [{ type: 'text', text: `Base character card not found: ${baseId}` }] }
      }
      if (lang === 'en') {
        const en = enChars[found.id]
        seeded = {
          style: found.画风 === '二次元' ? 'anime' : 'realistic',
          name: en?.name || found.姓名,
          gender: found.性别 === '男' ? 'male' : 'female',
          age: found.年龄,
          height: found.身高,
          appearance: `${en?.hair || found.发型}; natural makeup with authentic fine skin texture.`,
          outfit: `${en?.title || found.标题}: ${en?.summary || found.穿搭摘要}`,
          palette: found.色卡.map((c) => enTerms[c] || c),
        }
      } else {
        seeded = {
          style: found.画风 === '二次元' ? '二次元' : '写实',
          name: found.姓名,
          gender: found.性别 === '男' ? '男' : '女',
          age: found.年龄,
          height: found.身高,
          appearance: `${found.发型}；自然妆容，保留真实细腻纹理。`,
          outfit: `${found.标题}：${found.穿搭摘要}`,
          palette: found.色卡,
        }
      }
    }

    const result = buildMcpCharacterSheetPrompt({
      ...seeded,
      template: asString(args.template) as SheetTemplateId | undefined,
      lang,
      style: (asString(args.style) as SheetPromptInput['style']) ?? seeded.style,
      name: asString(args.name) ?? seeded.name,
      gender: (asString(args.gender) as SheetPromptInput['gender']) ?? seeded.gender,
      age: asString(args.age) ?? seeded.age,
      height: asString(args.height) ?? seeded.height,
      body_type: asString(args.body_type),
      appearance: asString(args.appearance) ?? seeded.appearance,
      outfit: asString(args.outfit) ?? seeded.outfit,
      modules: asStringArray(args.modules),
      palette: asStringArray(args.palette) ?? seeded.palette,
      region: asString(args.region),
      occupation: asString(args.occupation),
      hobbies: asString(args.hobbies),
      personality: asString(args.personality),
      notes: asString(args.notes),
      reference_count: asNumber(args.reference_count),
    })

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              template: result.template,
              prompt: result.prompt,
            },
            null,
            2,
          ),
        },
      ],
    }
  }

  return {
    isError: true,
    content: [{ type: 'text', text: `Unknown tool: ${name}` }],
  }
}

async function readResource(repo: GalleryRepository, uri: string, origin: string) {
  if (uri === 'gallery://stats') {
    const stats = await repo.getStats(origin)
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              site_url: stats.site_url,
              totals: stats.totals,
              sfw_default: stats.sfw_default,
            },
            null,
            2,
          ),
        },
      ],
    }
  }

  if (uri === 'gallery://categories') {
    const stats = await repo.getStats(origin)
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(stats, null, 2),
        },
      ],
    }
  }

  if (uri === 'gallery://templates') {
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              character_sheet_templates: SHEET_TEMPLATES,
              recipe_style_presets: RECIPE_STYLE_PRESETS,
            },
            null,
            2,
          ),
        },
      ],
    }
  }

  const itemMatch = uri.match(/^gallery:\/\/item\/(character|pose|costume|portrait)\/([^/?#]+)$/)
  if (itemMatch) {
    const type = itemMatch[1] as GalleryItemType
    const id = decodeURIComponent(itemMatch[2])
    const detail = await repo.getItemDetail(type, id, origin, false)
    if (!detail) {
      throw Object.assign(new Error(`Resource not found: ${uri}`), { rpcCode: -32002 })
    }
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(detail.item, null, 2),
        },
      ],
    }
  }

  throw Object.assign(new Error(`Unknown resource URI: ${uri}`), { rpcCode: -32002 })
}

function getPrompt(name: string, args: Record<string, unknown>) {
  if (name === 'compose-character-prompt') {
    const scene = asString(args.scene) || 'a fashionable portrait in a natural pose'
    const style = asString(args.style) || 'realistic'
    const preferCard = asString(args.prefer_character_card) === 'true'
    return {
      description: 'Guide selecting references from AI Pose Gallery and composing a multi-image generation recipe.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `I want to create an AI character artwork for this concept: ${scene}.`,
              preferCard
                ? '1. Call search_characters to find 2–3 matching original 3:2 character sheets.'
                : '1. Call search_portraits and search_costumes (or search_characters if a unified 3:2 character sheet fits better) to find matching candidates.',
              '2. Call search_poses to pick a pose with the right camera angle (include depth_url if helpful).',
              `3. Call compose_character_recipe with style_preset="${style}" to return the ordered high-res reference image URLs and ready-to-use prompt.`,
            ].join('\n'),
          },
        },
      ],
    }
  }

  if (name === 'design-character-sheet') {
    const concept = asString(args.concept) || 'an original fashion character'
    const template = asString(args.template) || 'outfit'
    const lang = asString(args.lang) === 'en' ? 'en' : 'zh'
    return {
      description: 'Guide building a 2K multi-view character reference sheet prompt.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Design a 2K character reference sheet for: ${concept}.`,
              '1. Optionally call search_characters to inspect existing character cards for wardrobe/palette inspiration.',
              `2. Call build_character_sheet_prompt with template="${template}" and lang="${lang}", filling detailed appearance, full outfit, breakdown modules, and 5-color palette.`,
              '3. Return the final prompt and recommended aspect ratio / resolution ready for image generation.',
            ].join('\n'),
          },
        },
      ],
    }
  }

  throw Object.assign(new Error(`Unknown prompt: ${name}`), { rpcCode: -32602 })
}

async function handleJsonRpcMessage(
  msg: JsonRpcRequest,
  repo: GalleryRepository,
  origin: string,
): Promise<{ response: JsonRpcResponse | null; negotiatedVersion?: string }> {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { response: jsonRpcError(msg?.id ?? null, -32600, 'Invalid Request') }
  }

  const isNotification = msg.id === undefined
  const id = msg.id ?? null
  const params = (msg.params && typeof msg.params === 'object' ? msg.params : {}) as Record<string, unknown>

  // Client notifications require no JSON-RPC response body
  if (isNotification) {
    return { response: null }
  }

  try {
    switch (msg.method) {
      case 'initialize': {
        const protocolVersion = negotiateProtocolVersion(params.protocolVersion)
        return {
          negotiatedVersion: protocolVersion,
          response: {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion,
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false },
                prompts: { listChanged: false },
              },
              serverInfo: MCP_SERVER_INFO,
              instructions: SERVER_INSTRUCTIONS,
            },
          },
        }
      }

      case 'ping':
        return { response: { jsonrpc: '2.0', id, result: {} } }

      case 'tools/list':
        return { response: { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } } }

      case 'tools/call': {
        const toolName = asString(params.name)
        if (!toolName) {
          return { response: jsonRpcError(id, -32602, 'Missing required parameter: name') }
        }
        const toolArgs = (
          params.arguments && typeof params.arguments === 'object' ? params.arguments : {}
        ) as Record<string, unknown>
        const result = await executeTool(repo, toolName, toolArgs, origin)
        return { response: { jsonrpc: '2.0', id, result } }
      }

      case 'resources/list':
        return { response: { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } } }

      case 'resources/templates/list':
        return { response: { jsonrpc: '2.0', id, result: { resourceTemplates: MCP_RESOURCE_TEMPLATES } } }

      case 'resources/read': {
        const uri = asString(params.uri)
        if (!uri) {
          return { response: jsonRpcError(id, -32602, 'Missing required parameter: uri') }
        }
        const result = await readResource(repo, uri, origin)
        return { response: { jsonrpc: '2.0', id, result } }
      }

      case 'prompts/list':
        return { response: { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } } }

      case 'prompts/get': {
        const promptName = asString(params.name)
        if (!promptName) {
          return { response: jsonRpcError(id, -32602, 'Missing required parameter: name') }
        }
        const promptArgs = (
          params.arguments && typeof params.arguments === 'object' ? params.arguments : {}
        ) as Record<string, unknown>
        const result = getPrompt(promptName, promptArgs)
        return { response: { jsonrpc: '2.0', id, result } }
      }

      case 'logging/setLevel':
        return { response: { jsonrpc: '2.0', id, result: {} } }

      default:
        return { response: jsonRpcError(id, -32601, `Method not found: ${msg.method}`) }
    }
  } catch (err) {
    const rpcCode = typeof (err as { rpcCode?: number })?.rpcCode === 'number' ? (err as { rpcCode: number }).rpcCode : -32603
    const message = err instanceof Error ? err.message : 'Internal error'
    return { response: jsonRpcError(id, rpcCode, message) }
  }
}

async function readBodyWithinLimit(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > limit) {
        await reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

export async function handleMcpRequest(params: {
  request: Request
  repo: GalleryRepository
  publicOrigin?: string
}): Promise<Response> {
  const { request, repo } = params
  const url = new URL(request.url)
  const origin = (params.publicOrigin || url.origin).replace(/\/+$/, '')
  const reqProtocolHeader = request.headers.get('mcp-protocol-version')
  const responseProtocolVersion = reqProtocolHeader
    ? negotiateProtocolVersion(reqProtocolHeader)
    : DEFAULT_PROTOCOL_VERSION

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(responseProtocolVersion),
    })
  }

  if (request.method === 'DELETE') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(responseProtocolVersion),
    })
  }

  if (request.method === 'GET') {
    const accept = (request.headers.get('accept') || '').toLowerCase()
    // Per MCP Streamable HTTP spec: stateless server without SSE notification stream returns 405 for SSE GET requests
    if (accept.includes('text/event-stream') && !accept.includes('text/html') && !accept.includes('application/json')) {
      return new Response(JSON.stringify({ error: 'SSE stream not supported; use POST JSON-RPC on this stateless MCP endpoint.' }), {
        status: 405,
        headers: {
          ...corsHeaders(responseProtocolVersion),
          Allow: 'POST, OPTIONS',
          'Content-Type': 'application/json; charset=utf-8',
        },
      })
    }

    // Human / healthcheck discovery payload
    return new Response(
      JSON.stringify(
        {
          ...MCP_SERVER_INFO,
          transport: 'streamable-http',
          stateless: true,
          endpoint: `${origin}/mcp`,
          protocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
          tools: MCP_TOOLS.map((t) => ({ name: t.name, title: t.title })),
          resources: MCP_RESOURCES.map((r) => r.uri),
          prompts: MCP_PROMPTS.map((p) => p.name),
          connectConfig: {
            mcpServers: {
              'ai-pose-gallery': {
                url: `${origin}/mcp`,
              },
            },
          },
        },
        null,
        2,
      ),
      {
        status: 200,
        headers: {
          ...corsHeaders(responseProtocolVersion),
          'Content-Type': 'application/json; charset=utf-8',
        },
      },
    )
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), {
      status: 405,
      headers: {
        ...corsHeaders(responseProtocolVersion),
        Allow: 'GET, POST, DELETE, OPTIONS',
        'Content-Type': 'application/json; charset=utf-8',
      },
    })
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(declaredLength) && declaredLength > MAX_MCP_BODY_BYTES) {
    return new Response(JSON.stringify(jsonRpcError(null, -32600, `Request body exceeds ${MAX_MCP_BODY_BYTES} bytes`)), {
      status: 413,
      headers: {
        ...corsHeaders(responseProtocolVersion),
        'Content-Type': 'application/json; charset=utf-8',
      },
    })
  }

  const rawText = await readBodyWithinLimit(request, MAX_MCP_BODY_BYTES)
  if (rawText === null) {
    return new Response(JSON.stringify(jsonRpcError(null, -32600, `Request body exceeds ${MAX_MCP_BODY_BYTES} bytes`)), {
      status: 413,
      headers: {
        ...corsHeaders(responseProtocolVersion),
        'Content-Type': 'application/json; charset=utf-8',
      },
    })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return new Response(JSON.stringify(jsonRpcError(null, -32700, 'Parse error: invalid JSON')), {
      status: 400,
      headers: {
        ...corsHeaders(responseProtocolVersion),
        'Content-Type': 'application/json; charset=utf-8',
      },
    })
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return new Response(JSON.stringify(jsonRpcError(null, -32600, 'Invalid Request: empty batch')), {
        status: 400,
        headers: {
          ...corsHeaders(responseProtocolVersion),
          'Content-Type': 'application/json; charset=utf-8',
        },
      })
    }
    const results: JsonRpcResponse[] = []
    let negotiated = responseProtocolVersion
    for (const item of parsed) {
      const handled = await handleJsonRpcMessage(item as JsonRpcRequest, repo, origin)
      if (handled.negotiatedVersion) negotiated = handled.negotiatedVersion
      if (handled.response) results.push(handled.response)
    }
    if (results.length === 0) {
      return new Response(null, { status: 202, headers: corsHeaders(negotiated) })
    }
    return new Response(JSON.stringify(results), {
      status: 200,
      headers: {
        ...corsHeaders(negotiated),
        'Content-Type': 'application/json; charset=utf-8',
      },
    })
  }

  const handled = await handleJsonRpcMessage(parsed as JsonRpcRequest, repo, origin)
  const negotiated = handled.negotiatedVersion || responseProtocolVersion
  if (!handled.response) {
    return new Response(null, {
      status: 202,
      headers: corsHeaders(negotiated),
    })
  }

  return new Response(JSON.stringify(handled.response), {
    status: 200,
    headers: {
      ...corsHeaders(negotiated),
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}
