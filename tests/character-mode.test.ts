import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { buildRecipePrompt, effectiveRecipe } from '../src/services/aiShared'
import { generateCharacterImage } from '../src/services/aiGenerator'
import { DEFAULT_PIXAI_PARAMS, PIXAI_MODEL, pixAiPayload, pixAiSources } from '../src/services/pixai'
import { comparisonReferences } from '../src/lib/comparisonReferences'
import { mergeStoredConfig } from '../src/store/studioConfig'
import type { ApiConfig, CharacterCardItem, CostumeItem, GenerationHistoryItem, PortraitItem, PoseItem, RecipeState } from '../src/types/gallery'

const nativeFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = nativeFetch
})

const character: CharacterCardItem = {
  id: 'char_001',
  姓名: '林清禾',
  性别: '女',
  年龄: '20',
  身高: '168cm',
  画风: '写实',
  分类: '现代都市',
  发型: '黑长直',
  标题: '白衬衫牛仔裤学院风',
  标签: ['学院风'],
  穿搭摘要: '白衬衫配深蓝牛仔裤',
  色卡: ['#ffffff'],
  原图: 'img/character/char_001.webp',
  缩略图: 'thumbs/character/char_001.webp',
  宽: 1536,
  高: 1024,
  字节数: 100000,
  检索: '林清禾',
}

const portrait: PortraitItem = {
  id: 'p_001',
  分区: '默认',
  发长: '长发',
  发型名称: '长卷发',
  标题: '长卷发',
  原图: 'img/portrait/p_001.webp',
  缩略图: 'thumbs/portrait/p_001.webp',
  宽: 512,
  高: 768,
  字节数: 10000,
  精选: false,
  热门: false,
  检索: '长卷发',
}

const costume: CostumeItem = {
  id: 'c_001',
  分类: '礼服',
  服装名称: '红色丝绒晚礼服',
  标签: ['礼服'],
  关键词: 'red velvet gown',
  原图: 'img/costume/c_001.webp',
  预览图: 'img/costume/c_001.webp',
  缩略图: 'thumbs/costume/c_001.webp',
  检索: '红色丝绒晚礼服',
}

const pose: PoseItem = {
  id: 'pose_001',
  体系: '全身单人',
  姿势编号: 'P001',
  分类: '站姿',
  姿势名称: '自然站姿',
  角度: '正面',
  原图: 'img/full_sexy_P001_front.png',
  缩略图: 'thumbs/full_sexy_P001_front.jpg',
  检索: '自然站姿',
}

const characterModeWithMixLeftovers: RecipeState = {
  mode: 'character',
  character,
  portrait,
  costume,
  pose,
  extraImages: [],
}

test('effectiveRecipe strips both portrait and costume in character mode, and strips character in mix mode', () => {
  const activeChar = effectiveRecipe(characterModeWithMixLeftovers)
  assert.equal(activeChar.character?.id, 'char_001')
  assert.equal(activeChar.portrait, null)
  assert.equal(activeChar.costume, null)
  assert.equal(activeChar.pose?.id, 'pose_001')

  const activeMix = effectiveRecipe({ ...characterModeWithMixLeftovers, mode: 'mix' })
  assert.equal(activeMix.character, null)
  assert.equal(activeMix.portrait?.id, 'p_001')
  assert.equal(activeMix.costume?.id, 'c_001')
  assert.equal(activeMix.pose?.id, 'pose_001')
})

test('buildRecipePrompt uses character card own outfit and never mentions leftover mix-mode costume', () => {
  const prompt = buildRecipePrompt(characterModeWithMixLeftovers, 'realistic')
  assert.match(prompt, /角色设定卡：图1/)
  assert.match(prompt, /整套服装、鞋袜与配饰完全一致/)
  assert.match(prompt, /按照图2中人体模型的动作和镜头角度摆姿势/)
  assert.match(prompt, /穿着图1角色设定卡中的完整服装与配饰/)
  assert.doesNotMatch(prompt, /红色丝绒晚礼服/)
  assert.doesNotMatch(prompt, /改穿下方服装参考图/)
  assert.doesNotMatch(prompt, /• 服装：/)
  assert.doesNotMatch(prompt, /• 人物：/)
})

test('generateCharacterImage in character mode uploads only character card and pose (never mix-mode costume or portrait)', async () => {
  const capturedBodies: any[] = []
  globalThis.fetch = (async (_url, init) => {
    capturedBodies.push(JSON.parse(String(init?.body)))
    return new Response(JSON.stringify({ data: [{ url: 'https://example.test/out.png' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const config: ApiConfig = mergeStoredConfig({
    activeProvider: 'gpt',
    imagePassMode: 'url',
    sendStitchedSheet: false,
    useProxy: false,
    providers: {
      gpt: { apiKey: 'test-key', baseUrl: 'https://api.openai.com/v1', model: 'gpt-image-2.5', customModel: '' },
    },
    gptParams: {
      endpointMode: 'images_edits_json',
      size: 'auto',
      quality: 'auto',
      inputFidelity: 'high',
      background: 'auto',
      outputFormat: 'png',
      moderation: 'auto',
    },
  })

  const prompt = buildRecipePrompt(characterModeWithMixLeftovers, config.stylePreset)
  await generateCharacterImage({ recipe: characterModeWithMixLeftovers, prompt, config })

  assert.equal(capturedBodies.length, 1)
  const sentUrls: string[] = capturedBodies[0].images.map((item: { image_url: string }) => item.image_url)
  assert.equal(sentUrls.length, 2, `expected only [character, pose], got: ${JSON.stringify(sentUrls)}`)
  assert.ok(sentUrls[0].includes('img/character/char_001.webp'))
  assert.ok(sentUrls[1].includes('img/full_sexy_P001_front.png'))
  assert.ok(sentUrls.every((u) => !u.includes('costume') && !u.includes('portrait')))
})

test('pixAiSources and pixAiPayload support 2-image character mode without leaking mix-mode portrait or costume', () => {
  const sources = pixAiSources(characterModeWithMixLeftovers)
  assert.deepEqual(sources, ['img/character/char_001.webp', 'img/full_sexy_P001_front.png'])
  const payload = pixAiPayload('character prompt', DEFAULT_PIXAI_PARAMS, ['char-media', 'pose-media'], PIXAI_MODEL)
  assert.deepEqual(payload.contextImages, ['char-media', 'pose-media'])
  assert.throws(
    () => pixAiSources({ ...characterModeWithMixLeftovers, character: null }),
    /角色卡模式/,
  )
})

test('comparisonReferences hides leftover mix-mode costume on character-mode history snapshots', () => {
  const historyItem: GenerationHistoryItem = {
    id: 'hist-1',
    createdAt: Date.now(),
    imageUrl: 'data:image/png;base64,AA==',
    provider: 'gpt',
    model: 'gpt-image-2.5',
    prompt: 'test',
    recipeSummary: '林清禾 + 自然站姿',
    snapshot: {
      recipe: characterModeWithMixLeftovers,
      prompt: 'test',
      settings: mergeStoredConfig({}),
      models: {} as any,
    },
  }
  const refs = comparisonReferences(historyItem)
  assert.deepEqual(refs.map((r) => r.id), ['character', 'pose'])
})
