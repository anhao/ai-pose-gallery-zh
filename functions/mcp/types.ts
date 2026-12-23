export interface CharacterCardRecord {
  id: string
  姓名: string
  性别: string
  年龄: string
  身高: string
  画风: string
  分类: string
  发型: string
  标题: string
  标签: string[]
  穿搭摘要: string
  色卡: string[]
  宽: number
  高: number
  字节数: number
  缩略图: string
  原图: string
  检索: string
}

export type PoseAssetMode = '3d' | 'lineart' | 'depth'

export interface PoseRecord {
  id: string
  体系: string
  姿势编号: string
  分类: string
  姿势名称: string
  角度: string
  缩略图: string
  原图: string
  线稿图?: string
  深度图?: string
  检索: string
}

export interface CostumeViewRecord {
  id: string
  label: string
  缩略图: string
  预览图: string
  原图: string
}

export interface CostumeRecord {
  id: string
  source?: 'charadb' | 'gia-anime' | 'shisei'
  一级分类?: '现实' | '二次元'
  来源?: string
  来源地址?: string
  日文名称?: string
  敏感?: boolean
  分类: string
  服装名称: string
  标签: string[]
  关键词: string
  缩略图: string
  预览图: string
  原图: string
  selectedView?: string
  views?: CostumeViewRecord[]
  检索: string
}

export interface PortraitRecord {
  id: string
  分区: string
  发长: string
  发型名称: string
  标题: string
  宽: number
  高: number
  字节数: number
  精选: boolean
  热门: boolean
  缩略图: string
  原图: string
  检索: string
}

export interface EnCharacterTranslation {
  name?: string
  title?: string
  hair?: string
  summary?: string
}

export interface AssetLoader {
  loadJson<T>(assetPath: string): Promise<T>
  loadAssetBytes?(assetPath: string): Promise<{ bytes: Uint8Array; mimeType: string } | null>
}

export interface McpEnv {
  ASSETS?: {
    fetch: (request: Request) => Promise<Response>
  }
  MCP_PUBLIC_ORIGIN?: string
}

export type GalleryItemType = 'character' | 'pose' | 'costume' | 'portrait'
