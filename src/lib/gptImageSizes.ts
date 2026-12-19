export const GPT_SIZES = {
  '1:1':  { '1K': '1024x1024', '2K': '2048x2048', '4K': '2880x2880' },
  '3:4':  { '1K': '768x1024',  '2K': '1536x2048', '4K': '2448x3264' },
  '4:3':  { '1K': '1024x768',  '2K': '2048x1536', '4K': '3264x2448' },
  '2:3':  { '1K': '672x1008',  '2K': '2048x3072', '4K': '2336x3504', standard: '1024x1536' },
  '3:2':  { '1K': '1008x672',  '2K': '3072x2048', '4K': '3504x2336', standard: '1536x1024' },
  '16:9': { '1K': '1280x720',  '2K': '2048x1152', '4K': '3840x2160' },
  '9:16': { '1K': '720x1280',  '2K': '1152x2048', '4K': '2160x3840' },
} as const

type Ratio = keyof typeof GPT_SIZES
export type GptImageSize = 'auto' | {
  [R in Ratio]: (typeof GPT_SIZES)[R][keyof (typeof GPT_SIZES)[R]]
}[Ratio]

export const STANDARD_SIZES = ['1024x1536', '1024x1024', '1536x1024', 'auto'] as const
export const GPT_RATIOS = Object.keys(GPT_SIZES) as Ratio[]

export function usesStandardSizes(model: string) {
  return /^gpt-image-1(?:\.5|-mini)?(?:-\d{4}-\d{2}-\d{2})?$/.test(model)
}

export function describeGptSize(size: GptImageSize) {
  for (const ratio of GPT_RATIOS) {
    for (const [resolution, pixels] of Object.entries(GPT_SIZES[ratio])) {
      if (pixels === size) return { ratio, resolution }
    }
  }
}

export function resolveGptSize(model: string, size: GptImageSize): GptImageSize {
  if (usesStandardSizes(model)) return STANDARD_SIZES.find(value => value === size) ?? 'auto'
  return describeGptSize(size) ? size : 'auto'
}

export function sizeForRatio(ratio: Ratio, resolution: string): GptImageSize {
  const sizes = GPT_SIZES[ratio]
  if (resolution === 'standard' && 'standard' in sizes) return sizes.standard
  if (resolution === '2K' || resolution === '4K') return sizes[resolution]
  return sizes['1K']
}
