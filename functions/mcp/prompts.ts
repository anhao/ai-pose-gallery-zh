import type {
  CharacterCardRecord,
  CostumeRecord,
  EnCharacterTranslation,
  PortraitRecord,
  PoseRecord,
} from './types.ts'

export interface McpRecipeEnLabels {
  characters?: Record<string, EnCharacterTranslation>
  poses?: Record<string, string>
  costumes?: Record<string, string>
  terms?: Record<string, string>
}

const CJK_RE = /[\u4e00-\u9fff]/

const BODY_TYPE_ZH_TO_EN: Record<string, string> = {
  '丰满曼妙沙漏曲线（纤腰长腿、上围饱满）': 'Curvy hourglass silhouette (slim waist, long legs, fuller bust)',
  '高挑匀称超模比例（修长双腿、线条利落）': 'Tall model proportions (long legs, sleek silhouette)',
  '纤细娇小少女比例（轻盈匀称、腰线清晰）': 'Petite slender proportions (light, balanced waist)',
  '健康紧致运动线条（肩颈挺拔、比例协调）': 'Toned athletic physique (poised shoulders, balanced frame)',
  '挺拔宽肩修长男模身材（轮廓利落）': 'Tall broad-shouldered male model build (crisp silhouette)',
}

function poseGroupKeyLocal(pose: PoseRecord): string {
  return pose.id.replace(/_(front|diag|side|high|low|top|back)$/i, '')
}

export const RECIPE_STYLE_PRESETS: Record<
  string,
  { label_zh: string; label_en: string; prompt_zh: string; prompt_en: string; isPhoto: boolean }
> = {
  none: {
    label_zh: '无预设（跟随参考图）',
    label_en: 'None (follow references)',
    prompt_zh: '',
    prompt_en: '',
    isPhoto: false,
  },
  realistic: {
    label_zh: '写实人像写真',
    label_en: 'Realistic portrait photo',
    prompt_zh: '写实商业摄影级质感，85mm 人像镜头，自然柔和光影，真实肌肤纹理与织物细节，8k 高清画质。',
    prompt_en: 'Commercial portrait photography, 85mm lens, natural soft lighting, authentic skin texture and fabric details, 8k crisp detail.',
    isPhoto: true,
  },
  fashion: {
    label_zh: '日韩杂志画报',
    label_en: 'Fashion magazine editorial',
    prompt_zh: '日韩时尚穿搭杂志画报风格，干净极简摄影棚背景，高级色调，突出人物颜值与服装剪裁。',
    prompt_en: 'East Asian fashion magazine editorial photography, clean minimal studio backdrop, refined color grading emphasizing tailoring and facial beauty.',
    isPhoto: true,
  },
  film: {
    label_zh: '复古胶片写真',
    label_en: 'Vintage 35mm film photo',
    prompt_zh: '35mm 富士胶片摄影质感，轻微胶片颗粒，柔和复古暖调，自然街拍光影与电影呼吸感。',
    prompt_en: '35mm Fujifilm analog photography, fine film grain, soft warm vintage tones, natural candid light and cinematic atmosphere.',
    isPhoto: true,
  },
  semi_real: {
    label_zh: '2.5D 游戏原画立绘',
    label_en: '2.5D game character art',
    prompt_zh: '2.5D 半写实高精度游戏角色原画，唯美厚涂光影，精致五官与华丽布料金属质感。',
    prompt_en: 'High-detail 2.5D semi-realistic commercial game character illustration, luminous painterly shading, refined facial features and fabric sheen.',
    isPhoto: false,
  },
  anime: {
    label_zh: '日系二次元插画',
    label_en: 'Japanese anime illustration',
    prompt_zh: '日系精致二次元插画风格，细腻赛璐璐与厚涂光影过渡，动漫角色立绘质感，色彩通透干净。',
    prompt_en: 'Refined Japanese anime character illustration, crisp cel-shading with soft painterly gradients, clean vibrant colors.',
    isPhoto: false,
  },
  cel_anime: {
    label_zh: '新海诚感动画电影',
    label_en: 'Anime feature film',
    prompt_zh: '动画电影级画面质感，清澈高饱和光影，细腻体积光与发丝高光，干净唯美的动漫色彩。',
    prompt_en: 'Theatrical anime film visual quality, luminous volumetric lighting, delicate hair rim-light, clear atmospheric colors.',
    isPhoto: false,
  },
  render3d: {
    label_zh: '3D 次世代角色渲染',
    label_en: '3D next-gen character render',
    prompt_zh: 'Unreal Engine 5 / Octane Render 次世代 3D 角色渲染，细腻次表面散射肌肤材质，电影级布光。',
    prompt_en: 'Next-gen Unreal Engine 5 / Octane 3D character render, realistic subsurface scattering skin shader, cinematic lighting.',
    isPhoto: false,
  },
  cyberpunk: {
    label_zh: '赛博朋克霓虹',
    label_en: 'Cyberpunk neon',
    prompt_zh: '赛博朋克科幻视觉风格，雨夜霓虹冷暖双色轮廓光，未来感材质反光与电影级氛围。',
    prompt_en: 'Cyberpunk sci-fi aesthetic, rainy night dual-tone neon rim light, futuristic material reflections, cinematic mood.',
    isPhoto: false,
  },
  concept_sheet: {
    label_zh: '角色设定集立绘（纯白底）',
    label_en: 'Character concept art (white bg)',
    prompt_zh: '标准角色设定集全身立绘，纯白干净无杂物背景，均匀漫反射布光，清晰展示全身服装结构与配饰细节。',
    prompt_en: 'Clean full-body character concept illustration on a pure white studio background with even soft lighting showing full outfit structure.',
    isPhoto: false,
  },
}

export function buildMcpRecipePrompt(params: {
  character?: CharacterCardRecord | null
  portrait?: PortraitRecord | null
  costume?: CostumeRecord | null
  pose?: PoseRecord | null
  stylePreset?: string
  lang?: 'zh' | 'en'
  enLabels?: McpRecipeEnLabels
}): string {
  const lang = params.lang === 'en' ? 'en' : 'zh'
  const enLabels = params.enLabels
  const presetKey = params.stylePreset && params.stylePreset in RECIPE_STYLE_PRESETS ? params.stylePreset : 'realistic'
  const styleInfo = RECIPE_STYLE_PRESETS[presetKey]
  const activeCharacter = params.character || null
  const activePortrait = activeCharacter ? null : (params.portrait || null)
  const activeCostume = params.costume || null
  const activePose = params.pose || null
  const faceless = !activeCharacter && !activePortrait && Boolean(activeCostume && activePose)

  const clauses: string[] = []
  let idx = 1
  let characterIdx = 0
  let costumeIdx = 0

  if (lang === 'en') {
    if (activeCharacter) {
      characterIdx = idx
      const enChar = enLabels?.characters?.[activeCharacter.id]
      const charName = enChar?.name || activeCharacter.姓名
      const charTitle = enChar?.title || activeCharacter.标题
      if (activeCostume) {
        clauses.push(
          `• Character Sheet (Image ${idx}): Multi-view turnaround sheet of one single character (${charName} · ${charTitle}), NOT multiple people. Strictly keep this character's face shape, facial features, hairstyle, hair color, skin tone, and body proportions; replace the outfit with the costume reference below. Do not copy the sheet's grid borders, color swatches, or text labels — output a single cohesive artwork.`,
        )
      } else {
        clauses.push(
          `• Character Sheet (Image ${idx}): Multi-view turnaround & outfit breakdown sheet of one single character (${charName} · ${charTitle}), NOT multiple people. Strictly preserve the character's face, hairstyle, body proportions, and complete outfit, hosiery, footwear, and accessories. Do not copy grid lines, swatches, or text labels — output a single cohesive artwork.`,
        )
      }
      idx++
    }
    if (activePortrait) {
      const rawHair = activePortrait.发型名称 && activePortrait.发型名称 !== '标准基础款' ? activePortrait.标题 : activePortrait.发长
      const hairDesc =
        enLabels?.terms?.[rawHair] ||
        enLabels?.terms?.[activePortrait.发型名称] ||
        enLabels?.terms?.[activePortrait.发长] ||
        rawHair
      const outfitNote = activeCostume ? '' : ' Keep visible clothing from Image 1; do not copy mannequin surfaces from the pose reference.'
      clauses.push(
        `• Subject (Image ${idx}): Preserve the face shape, facial features, hairstyle (${hairDesc}), hair color, and uniform skin tone across face and exposed skin.${outfitNote}`,
      )
      idx++
    }
    if (activeCostume) {
      const costumeDesc =
        (activeCostume.关键词 && !CJK_RE.test(activeCostume.关键词) ? activeCostume.关键词 : '') ||
        enLabels?.costumes?.[activeCostume.id] ||
        activeCostume.服装名称
      clauses.push(
        `• Outfit (Image ${idx}): Dress the character in the complete outfit and accessories shown in Image ${idx} (${costumeDesc}), faithfully matching every color, cut, fabric texture, and accessory.`,
      )
      costumeIdx = idx
      idx++
    }
    if (activePose) {
      const wear = costumeIdx
        ? `, wearing the outfit from Image ${costumeIdx}`
        : characterIdx
          ? `, wearing the full outfit from Image ${characterIdx}`
          : ''
      const poseNameEn = enLabels?.poses?.[poseGroupKeyLocal(activePose)] || activePose.姿势名称
      const angleEn = enLabels?.terms?.[activePose.角度] || activePose.角度
      clauses.push(
        `• Pose & Framing (Image ${idx}): Follow the body pose and camera angle in Image ${idx} (${poseNameEn}, ${angleEn}). Use Image ${idx} strictly as pose/composition guidance — render a realistic/styled character${wear}, never a gray 3D mannequin or depth map surface.`,
      )
      idx++
    }
    if (faceless) {
      clauses.push('• Faceless Display: Render an adult fashion model with natural uniform skin tone and no facial features, wearing the reference outfit cleanly.')
    }
    if (!clauses.length) {
      return 'Select at least one character card, portrait, costume, or pose reference.'
    }
    const lines = [
      `Generate one cohesive ${faceless ? 'outfit showcase image' : styleInfo.isPhoto ? 'photorealistic portrait image' : 'character illustration'} based on the ${idx - 1} reference image(s) in order:`,
      ...clauses,
    ]
    if (styleInfo.prompt_en) {
      lines.push(`• Style: ${styleInfo.prompt_en} Balanced anatomy, natural hands, cohesive lighting.`)
    }
    lines.push('No text, labels, watermarks, or collage borders in the final image.')
    return lines.join('\n')
  }

  // Chinese prompt (aligned with Studio buildRecipePrompt)
  if (activeCharacter) {
    characterIdx = idx
    const charName = `（${activeCharacter.姓名} · ${activeCharacter.标题}）`
    if (activeCostume) {
      clauses.push(
        `• 角色设定卡：图${idx}是一张同一位角色的设定参考卡${charName}（包含多视角三视图与细节，不是多个人物）。请严格保持该角色的脸型、五官、发型、发色、肤色与身材比例一致；服装改穿下方服装参考图中的整套穿搭；不要复制角色卡的网格排版、边框或文字标签，仅生成单张完整成图。`,
      )
    } else {
      clauses.push(
        `• 角色设定卡：图${idx}是一张同一位角色的设定参考卡${charName}（左侧为同一人的正/侧/背三视图，右侧为服装拆解与配饰细节，不是多个人物）。请严格保持该角色的脸型、五官、发型、发色、身材比例以及整套服装、鞋袜与配饰完全一致；不要复制角色卡的网格排版、边框、色卡或文字标签，仅生成单张完整成图。`,
      )
    }
    idx++
  }
  if (activePortrait) {
    const hairDesc = activePortrait.发型名称 && activePortrait.发型名称 !== '标准基础款' ? activePortrait.标题 : activePortrait.发长
    const skin = '人物的肤色必须与图一人物一致，所有裸露皮肤（包括服装镂空处露出的皮肤）必须与脸部肤色统一，统一后的肤色与质感按风格要求呈现。'
    const outfit = activeCostume ? '' : '保留图1人物原有可见服装与配饰，不复制姿势参考图的服装或白模外观。'
    clauses.push(`• 人物：图${idx}中的人物，保持其脸型、五官、发型（${hairDesc}）和发色一致。${skin}${outfit}`)
    idx++
  }
  if (activeCostume) {
    costumeIdx = idx
    clauses.push(
      `• 服装：让人物穿上图${idx}中展示的整套服装和配饰（参考名称：${activeCostume.服装名称}），每件单品的颜色、款式、面料与配饰都以图${idx}为准，名称仅作辅助说明。`,
    )
    idx++
  }
  if (activePose) {
    const wear = costumeIdx
      ? `，穿着图${costumeIdx}的服装`
      : characterIdx
        ? `，穿着图${characterIdx}角色设定卡中的完整服装与配饰`
        : ''
    const body = styleInfo.isPhoto ? `最终画面中的人物是真人，皮肤真实自然${wear}` : `人物的肤色与质感按风格要求呈现${wear}`
    clauses.push(`• 姿势：按照图${idx}中人体模型的动作和镜头角度摆姿势（${activePose.姿势名称}，${activePose.角度}）；图${idx}只是动作示意，${body}。`)
    idx++
  }
  if (faceless) {
    clauses.push('• 无脸展示：生成一位穿着参考服装的成年展示人物，脸部保持无五官的自然肤色表面，不添加眼睛、鼻子、嘴巴或具体人物身份；全身裸露皮肤的颜色统一，不照搬服装图或姿势图的灰白人台材质。')
  }
  if (!clauses.length) {
    return '请先选择角色卡或人像/服装/姿势参考图。'
  }
  const lines = [
    `请根据${activeCharacter ? '提供的角色设定参考' : `提供的 ${idx - 1} 张参考图`}，生成一张完整的${faceless ? '人物穿搭展示图' : styleInfo.isPhoto ? '真实人物照片' : '人物图像'}：`,
    ...clauses,
  ]
  if (styleInfo.prompt_zh) {
    lines.push(`• 风格：${styleInfo.prompt_zh} ${faceless ? '人物比例协调，手部自然，脸部无五官，光影统一。' : '人物比例协调，手部与五官自然，光影统一。'}`)
  }
  lines.push('画面中没有任何文字、标志或水印。')
  return lines.join('\n')
}

export type SheetTemplateId = 'outfit' | 'lineup' | 'studio' | 'classic'

export const SHEET_TEMPLATES: Array<{
  id: SheetTemplateId
  label_zh: string
  label_en: string
  aspect_ratio: '3:2' | '16:9' | '4:3'
  recommended_size: '1536x1024' | '1536x864' | '1536x1152'
  summary: string
}> = [
  {
    id: 'outfit',
    label_zh: '套装参考卡',
    label_en: 'Outfit Reference Sheet',
    aspect_ratio: '3:2',
    recommended_size: '1536x1024',
    summary: 'Left 55% full-body 3-view turnaround + right 45% ghost-mannequin outfit breakdown & 5-color swatch strip',
  },
  {
    id: 'lineup',
    label_zh: '白底六格',
    label_en: '6-Panel White Lineup',
    aspect_ratio: '16:9',
    recommended_size: '1536x864',
    summary: 'Pure white seamless studio backdrop, zero text: 3 full-body views + 3 headshot views (front/3-4/side)',
  },
  {
    id: 'studio',
    label_zh: '灰棚四格',
    label_en: '4-Panel Studio Gray',
    aspect_ratio: '3:2',
    recommended_size: '1536x1024',
    summary: 'Minimal light-gray studio backdrop, zero text: left hero portrait close-up + right full-body 3-view turnaround',
  },
  {
    id: 'classic',
    label_zh: '经典设定表',
    label_en: 'Classic Character Sheet',
    aspect_ratio: '4:3',
    recommended_size: '1536x1152',
    summary: 'Left profile card (name/age/height/occupation/personality) + center height-scaled 3-view + right 3 detail panels',
  },
]

export interface SheetPromptInput {
  template?: SheetTemplateId
  lang?: 'zh' | 'en'
  style?: '写实' | '二次元' | 'realistic' | 'anime'
  name?: string
  gender?: '女' | '男' | 'female' | 'male'
  age?: string
  height?: string
  body_type?: string
  appearance?: string
  outfit?: string
  modules?: string[]
  palette?: string[]
  region?: string
  occupation?: string
  hobbies?: string
  personality?: string
  notes?: string
  reference_count?: number
}

export function buildMcpCharacterSheetPrompt(input: SheetPromptInput): {
  template: (typeof SHEET_TEMPLATES)[number]
  prompt: string
} {
  const tplId: SheetTemplateId =
    input.template && ['outfit', 'lineup', 'studio', 'classic'].includes(input.template) ? input.template : 'outfit'
  const meta = SHEET_TEMPLATES.find((t) => t.id === tplId) || SHEET_TEMPLATES[0]
  const isEn = input.lang === 'en'
  const isAnime = input.style === '二次元' || input.style === 'anime'
  const isMale = input.gender === '男' || input.gender === 'male'
  const refCount = Math.max(0, Math.min(4, Math.floor(input.reference_count ?? 0)))
  const hasRefs = refCount > 0

  const age = input.age?.trim() || '23'
  const height = input.height?.trim() || (isMale ? '182 cm' : '168 cm')
  const name = input.name?.trim() || (isEn ? 'Lin Qinghe' : '苏晚星')
  const appearance =
    input.appearance?.trim() ||
    (isEn
      ? 'Fair luminous skin, refined East Asian oval face, natural makeup, long dark brown wavy hair with natural strands and authentic skin texture.'
      : '冷白通透肌肤，精致东方鹅蛋脸，自然清透妆容，深棕大波浪长发，保留真实肌肤纹理，不做塑料磨皮。')
  const outfit =
    input.outfit?.trim() ||
    (isEn
      ? 'Champagne ivory structured strapless mini dress with princess seams, pearl-drop silver necklace, minimal ankle-strap heels.'
      : '香槟米白重磅哑光缎面收腰连衣短裙，精致公主线剪裁，细银链水滴吊坠，香槟银一字带高跟凉鞋。')
  const modules = input.modules?.filter(Boolean).length
    ? input.modules.filter(Boolean)
    : isEn
      ? ['Dress Front', 'Dress Back', 'Collar & Seam Detail', 'Fabric Texture', 'Accessories', 'Footwear', 'Color Palette']
      : ['套装 正面', '套装 背面', '剪裁与领口细节', '面料材质纹理', '配饰细节', '鞋履', '配色色卡']
  const palette = input.palette?.filter(Boolean) || []

  const quality = isEn
    ? isAnime
      ? 'Top-tier 2.5D Japanese game artbook character sheet style (refined cel-shading blended with painterly light, not a real photo), soft even lighting.'
      : 'Clean high-end fashion lookbook / apparel catalog studio photography, soft even studio lighting, authentic natural skin texture without plastic airbrushing.'
    : isAnime
      ? '顶级日系商业游戏 2.5D 原画与角色设定画册质感（精致赛璐璐与细腻厚涂结合，非真实照片），柔和均匀无杂光。'
      : '干净的高端服装目录 / 时尚画册棚拍写实摄影质感，柔和均匀的棚拍光，皮肤保留真实细腻纹理，不做塑料磨皮。'

  const refRule = isEn
    ? hasRefs
      ? `[Reference Rules] ${refCount} reference image(s) attached: preserve the subject's face shape, facial features, skin tone, hairstyle, and visible outfit consistently across every view. Do not copy reference backgrounds, watermarks, text, or collage borders.`
      : '[Original Character] 100% original adult character; do not depict real celebrities or copyrighted IP.'
    : hasRefs
      ? `【参考图规则】已提供 ${refCount} 张参考图：优先沿用参考图中的人物脸型、五官、肤色、发型与可见穿搭，不要复制参考图背景、水印、文字或原有排版。`
      : '【原创设定】纯原创成年角色，不模仿任何真实明星或受版权保护的角色。'

  const bodyTypeEn = input.body_type ? BODY_TYPE_ZH_TO_EN[input.body_type.trim()] || input.body_type.trim() : ''

  const identity = isEn
    ? [
        `- Adult ${isMale ? 'male' : 'female'}, age ${age}, height ${height}`,
        bodyTypeEn ? `- Body proportions: ${bodyTypeEn}` : '',
        `- Face, hair & makeup: ${appearance}`,
        `- Complete outfit & accessories: ${outfit}`,
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `- 性别与年龄：${age} 岁成年${isMale ? '男' : '女'}性，身高 ${height}`,
        input.body_type ? `- 身材比例：${input.body_type}` : '',
        `- 外貌与妆发：${appearance}`,
        `- 完整套装穿搭：${outfit}`,
      ]
        .filter(Boolean)
        .join('\n')

  let prompt = ''
  if (tplId === 'outfit') {
    prompt = isEn
      ? [
          `Create a landscape 3:2 (2K HD) adult character outfit reference sheet. ${quality} Seamless warm off-white / light-gray studio backdrop.`,
          '',
          '[Layout]',
          'Left ~55%: full-body standing 3-view turnaround (front, side, back) of the EXACT same character from head to shoes, equal height, relaxed natural stance, both feet on the floor.',
          'Right ~45%: neat thin-bordered grid showing ghost-mannequin garment breakdowns (no human body or plastic mannequin), close-up fabric/hardware details, standalone footwear, and a 5-swatch color palette strip.',
          '',
          refRule,
          '',
          '[Character & Outfit Specification (visual reference only, do not print profile text)]',
          identity,
          '',
          '[Right-Side Breakdown Modules (100% consistent with left 3-view)]',
          ...modules.map((m) => `- ${m}`),
          palette.length
            ? `- Color palette: 5 clean solid swatches (${palette.join(', ')}) with NO text labels.`
            : '- Color palette: 5 clean solid swatches with NO text labels.',
          '',
          '[Strict Constraints]',
          '- Same person, same face, same hairstyle, same outfit across all three left views. No second person, bad hands, or extra limbs.',
          '- Floating ghost mannequin only for garment breakdowns. Short clean top-left title per right module only; no bottom captions, watermarks, logos, or handheld props.',
          input.notes?.trim() ? `\n[Additional Notes]\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `创作一张横版 3:2 的成年原创角色套装参考图，目标 2K 高清；${quality}浅灰暖白无缝背景。`,
          '',
          '【版式】',
          '左侧约 55% 放同一角色的正面、侧面、背面三张完整全身站姿，完整呈现从头顶到鞋底的套装、袜饰与鞋履，三张图等高、站姿自然放松、双脚落地；',
          '右侧约 45% 放同一套装的拆解、局部细节与色卡，排成整齐清晰的细边框模块网格。',
          '',
          refRule,
          '',
          '【角色与穿搭设定（只作为外观依据，文字档案不印在画面）】',
          identity,
          '',
          '【右侧拆解模块（必须与左侧穿着完全一致）】',
          ...modules.map((m) =>
            m.includes('色卡')
              ? `- ${m}（5 个干净纯色块${palette.length ? `，参考主色：${palette.join('、')}` : ''}，色块旁不印文字）`
              : `- ${m}（纯浮空隐形人台展示，无人体）`,
          ),
          '',
          '【严格约束】',
          '- 左侧三张图必须是同一个人的正面、侧面、背面完整全身，同一张脸、同一发型、同一套服装，不得出现第二个人、重复人物、错误手指或多余肢体。',
          `- 右侧服装拆解采用纯浮空隐形人台；每个模块仅保留左上角简短清晰的中文无衬线标题（${modules.map((m) => `“${m}”`).join('、')}），图片底部不加注释小字；配色色卡不印文字；无水印、无 logo、无手持杂物。`,
          input.notes?.trim() ? `\n【补充要求】\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
  } else if (tplId === 'lineup') {
    prompt = isEn
      ? [
          `Create a landscape 16:9 (2K HD) six-panel white-backdrop character turnaround sheet. ${quality} Pure seamless warm-white backdrop.`,
          '',
          refRule,
          '',
          '[Character Specification]',
          identity,
          '',
          '[Six Vertical Panels Left to Right (Zero Text)]',
          '1) Full-body front view (head to shoes, relaxed stance)',
          '2) Full-body side profile view (exact same height & baseline)',
          '3) Full-body back view (showing back hairstyle & outfit back)',
          '4) Front head & shoulders close-up',
          '5) Three-quarter head & shoulders close-up',
          '6) Side profile head & shoulders close-up',
          '',
          '[Strict Constraints]',
          '- Absolute zero text, labels, watermarks, logos, or borders anywhere in the image. Consistent identity and outfit across all 6 panels.',
          input.notes?.trim() ? `\n[Additional Notes]\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `创作一张横版 16:9 的纯白底无文字六格角色设定卡，目标 2K 高清；${quality}纯白无缝摄影棚背景。`,
          '',
          refRule,
          '',
          '【角色与穿搭设定】',
          identity,
          '',
          '【从左到右六格构图（整图零文字）】',
          '1) 正面全身站姿（头顶到鞋底完整呈现，站姿自然）',
          '2) 侧面全身站姿（与正面等高对齐）',
          '3) 背面全身站姿（清晰展示背面发型与服装后背设计）',
          '4) 正面头肩特写',
          '5) 四分之三侧面头肩特写',
          '6) 纯侧面头肩特写',
          '',
          '【严格约束】',
          '- 整张画面严禁出现任何文字、标签、编号、水印、logo 或分割线；六格必须为绝对同一位角色与同一套穿搭。',
          input.notes?.trim() ? `\n【补充要求】\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
  } else if (tplId === 'studio') {
    prompt = isEn
      ? [
          `Create a landscape 3:2 (2K HD) four-panel minimal gray-studio character turnaround sheet. ${quality} Smooth matte light-gray studio backdrop.`,
          '',
          refRule,
          '',
          '[Character Specification]',
          identity,
          '',
          '[Four-Panel Layout (Zero Text)]',
          'Left ~40%: Large chest-up hero portrait facing camera with authentic eyes, hair strands, and collar details.',
          'Right ~60%: Three full-body standing views side by side (front, side profile, back) aligned on the same floor baseline.',
          '',
          '[Strict Constraints]',
          '- Zero text, captions, numbers, rulers, or watermarks anywhere. Exact same character, hair, and outfit across all 4 frames.',
          input.notes?.trim() ? `\n[Additional Notes]\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `创作一张横版 3:2 的极简灰棚无文字四格角色参考图，目标 2K 高清；${quality}细腻浅暖灰无缝摄影棚背景。`,
          '',
          refRule,
          '',
          '【角色与穿搭设定】',
          identity,
          '',
          '【四格版式（整图零文字）】',
          '左侧约 40%：高清胸像大特写，突出五官神态、眼神光、发丝层次与领口配饰细节。',
          '右侧约 60%：同一角色的正面、侧面、背面三张完整全身站姿并排展示，脚底水平线完全对齐。',
          '',
          '【严格约束】',
          '- 画面中不出现任何文字、标尺、标签、水印或手持杂物；四格人物相貌、发型与穿搭 100% 统一。',
          input.notes?.trim() ? `\n【补充要求】\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
  } else {
    // classic 4:3
    const region = input.region?.trim() || (isEn ? 'Shanghai' : '上海')
    const occupation = input.occupation?.trim() || (isEn ? 'Fashion Stylist' : '时尚造型师')
    const hobbies = input.hobbies?.trim() || (isEn ? 'Film photography, art galleries' : '胶片摄影、艺术展、爵士乐')
    const personality = input.personality?.trim() || (isEn ? 'Poised, warm, observant' : '优雅从容、温柔又有主见')
    prompt = isEn
      ? [
          `Create a landscape 4:3 (2K HD) classic structured character design sheet. ${quality} Clean warm off-white editorial paper background.`,
          '',
          refRule,
          '',
          '[Three-Column Layout]',
          `Left column (~24%): Clean profile sidebar printing ONLY these fields cleanly — Name: ${name}, Age: ${age}, Height: ${height}, Region: ${region}, Occupation: ${occupation}, Hobbies: ${hobbies}, Personality: ${personality}.`,
          'Center column (~52%): Full-body front, side, and back turnaround standing on a subtle height proportion scale.',
          'Right column (~24%): 3 stacked close-up detail boxes (expression/face close-up, key garment/accessory detail, footwear close-up).',
          '',
          '[Character Specification]',
          identity,
          '',
          '[Strict Constraints]',
          '- Keep printed typography crisp and error-free; no watermarks or extra clutter; 100% consistent character across all panels.',
          input.notes?.trim() ? `\n[Additional Notes]\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `创作一张横版 4:3 的经典三栏结构角色设定表，目标 2K 高清；${quality}干净浅米白画册纸感背景。`,
          '',
          refRule,
          '',
          '【三栏版式】',
          `左栏（约 24%）：极简中文角色档案栏，仅清晰排印以下字段：姓名「${name}」、年龄「${age}岁」、身高「${height}」、地区「${region}」、职业「${occupation}」、爱好「${hobbies}」、性格「${personality}」。`,
          '中栏（约 52%）：同一角色正面、侧面、背面全身三视图站姿，搭配浅灰极细身高比例参考线。',
          '右栏（约 24%）：纵向 3 个细边框局部特写框（五官神态特写、核心服装/配饰工艺特写、鞋履特写）。',
          '',
          '【角色与穿搭设定】',
          identity,
          '',
          '【严格约束】',
          '- 排版克制清晰，避免乱码错字；所有视图保持绝对同一张脸、同一发型与同一套服装；无水印、无多余杂物。',
          input.notes?.trim() ? `\n【补充要求】\n${input.notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
  }

  return { template: meta, prompt }
}
