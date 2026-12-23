import type { CharacterCardItem } from '@/types/gallery'

export type CharacterSheetTemplateId = 'outfit' | 'lineup' | 'studio' | 'classic'
export type CharacterSheetPromptLang = 'zh' | 'en'
export type CharacterSheetStyle = '写实' | '二次元'

export interface CharacterSheetTemplateMeta {
  id: CharacterSheetTemplateId
  label: string
  aspectRatio: '3:2' | '16:9' | '4:3'
  gptSize: '1536x1024' | '1536x864' | '1536x1152'
  summary: string
  hasTextLabels: boolean
}

export const CHARACTER_SHEET_TEMPLATES: CharacterSheetTemplateMeta[] = [
  {
    id: 'outfit',
    label: '套装参考卡',
    aspectRatio: '3:2',
    gptSize: '1536x1024',
    summary: '左三视图全身 + 右隐形人台拆解与 5 色色卡',
    hasTextLabels: true,
  },
  {
    id: 'lineup',
    label: '白底六格',
    aspectRatio: '16:9',
    gptSize: '1536x864',
    summary: '纯白底无文字 · 三视图全身 + 3 角度头部特写',
    hasTextLabels: false,
  },
  {
    id: 'studio',
    label: '灰棚四格',
    aspectRatio: '3:2',
    gptSize: '1536x1024',
    summary: '极简灰棚无文字 · 左侧大特写 + 右侧全身三视图',
    hasTextLabels: false,
  },
  {
    id: 'classic',
    label: '经典设定表',
    aspectRatio: '4:3',
    gptSize: '1536x1152',
    summary: '角色档案栏 + 身高比例三视图 + 细节面板',
    hasTextLabels: true,
  },
]

export const BODY_TYPE_OPTIONS = [
  '丰满曼妙沙漏曲线（纤腰长腿、上围饱满）',
  '高挑匀称超模比例（修长双腿、线条利落）',
  '纤细娇小少女比例（轻盈匀称、腰线清晰）',
  '健康紧致运动线条（肩颈挺拔、比例协调）',
  '挺拔宽肩修长男模身材（轮廓利落）',
] as const

export interface CharacterSheetDraft {
  template: CharacterSheetTemplateId
  promptLang: CharacterSheetPromptLang
  style: CharacterSheetStyle
  name: string
  gender: '女' | '男'
  age: string
  height: string
  bodyType: string
  appearance: string
  outfit: string
  modules: string
  palette: string
  region: string
  occupation: string
  hobbies: string
  personality: string
  notes: string
}

export interface CharacterSheetPreset {
  id: string
  label: string
  draft: Partial<CharacterSheetDraft>
}

export const DEFAULT_CHARACTER_DRAFT: CharacterSheetDraft = {
  template: 'outfit',
  promptLang: 'zh',
  style: '写实',
  name: '苏晚星',
  gender: '女',
  age: '23',
  height: '168 cm',
  bodyType: BODY_TYPE_OPTIONS[0],
  appearance:
    '冷白通透肌肤，明艳清透的东方鹅蛋脸，自然眉眼与水光裸粉唇；深棕浪漫大波浪长卷发自然披散，保留真实皮肤纹理，不做塑料磨皮。',
  outfit:
    '香槟米白重磅哑光缎面鱼骨收腰抹胸短礼服，胸口心形微折边配斜向公主线；一对纯白蓬松仿鸵鸟毛手腕袖套；细银链水滴形深蓝宝石吊坠；香槟银细一字带水钻搭扣高跟凉鞋。',
  modules:
    '礼服裙 正面、礼服裙 背面、胸口与公主线细节、羽毛袖套、蓝宝石吊坠细节、面料与羽毛纹理、一字带高跟凉鞋、配色色卡',
  palette: '香槟米白、纯白、宝石蓝、香槟银、浅暖金',
  region: '上海',
  occupation: '时尚造型师',
  hobbies: '艺术展、胶片摄影、爵士乐',
  personality: '优雅从容、观察力敏锐、温柔又有主见',
  notes: '',
}

export const CHARACTER_SHEET_PRESETS: CharacterSheetPreset[] = [
  {
    id: 'alluring',
    label: '纯欲辣妹',
    draft: {
      style: '写实',
      name: '沈洛瑶',
      gender: '女',
      age: '23',
      height: '169 cm',
      bodyType: BODY_TYPE_OPTIONS[0],
      appearance:
        '冷白奶油肌，明艳精致小V脸，微微上挑杏眼与水光豆沙粉唇；蜜茶棕中分大波浪长卷发，佩戴极简珍珠锁骨链。',
      outfit:
        '香槟金重磅真丝荡领修身吊带包臀短裙，极细双肩带与腰部立体省道收腰；香槟金极简一字带细高跟凉鞋；单颗淡水珍珠细金锁骨链。',
      modules: '真丝吊带裙 正面、真丝吊带裙 背面、胸口褶皱与面料光泽、极细肩带工艺、珍珠锁骨链、细跟凉鞋、配色色卡',
      palette: '香槟金、珍珠白、浅杏米、暖驼、裸金',
    },
  },
  {
    id: 'swim',
    label: '泳装度假',
    draft: {
      style: '写实',
      name: '林婉汐',
      gender: '女',
      age: '24',
      height: '170 cm',
      bodyType: BODY_TYPE_OPTIONS[0],
      appearance:
        '白皙通透冷白皮，清冷大气的东方五官，自然清透妆容；墨黑中分柔顺及腰大波浪长发，佩戴细银流苏耳坠。',
      outfit:
        '珍珠白褶皱挂脖露背修身连体泳衣（颈间点缀精致碎钻扣件）；外搭银丝微闪透肤长款雪纺轻纱防晒罩衫；白色细带珍珠平底度假凉拖。',
      modules: '褶皱挂脖泳衣 正面、连体泳衣 露背背面、挂脖碎钻扣件特写、银丝轻纱长罩衫、轻纱面料微距纹理、细带珍珠凉拖、配色色卡',
      palette: '珍珠白、浅银灰、香槟米、纯白、浅暖杏',
    },
  },
  {
    id: 'sweet',
    label: '甜美少女',
    draft: {
      style: '写实',
      name: '林甜夏',
      gender: '女',
      age: '22',
      height: '165 cm',
      bodyType: BODY_TYPE_OPTIONS[2],
      appearance:
        '白皙通透瓷白肌，清甜初恋脸，清澈水灵大眼与樱花粉水光唇；深栗棕微卷中长发配轻薄空气刘海与奶油白珍珠发夹。',
      outfit:
        '奶油白修身收腰方领泡泡袖短连衣裙，胸口精致棉质蕾丝花边与抽褶剪裁；细银链单颗珍珠项链；奶白色蕾丝边中筒堆堆袜；浅米白漆皮蝴蝶结中粗跟玛丽珍鞋。',
      modules: '连衣裙 正面、连衣裙 背面、方领与蕾丝抽褶细节、泡泡袖细节、珍珠项链与发夹、蕾丝中筒袜、蝴蝶结玛丽珍鞋、配色色卡',
      palette: '奶油白、珍珠白、浅樱粉、香槟米、浅棕',
    },
  },
  {
    id: 'guofeng',
    label: '国风雅韵',
    draft: {
      style: '写实',
      name: '裴晚晴',
      gender: '女',
      age: '25',
      height: '169 cm',
      bodyType: BODY_TYPE_OPTIONS[0],
      appearance:
        '古典温婉东方美人，柳叶细眉、明眸皓齿、正红丝绒唇妆；乌黑低盘发配金饰步摇与珍珠耳坠，白皙肤质。',
      outfit:
        '绯红重磅织金暗纹立领盘扣高开衩修身长旗袍，裙身饰精致金色折扇与梅花苏绣纹样，手工滚边琵琶盘扣；香槟缎面尖头细跟刺绣高跟鞋。',
      modules: '长旗袍 正面、长旗袍 背面、织金面料细节、立领盘扣工艺、裙摆苏绣花纹、缎面高跟鞋、配色色卡',
      palette: '绯红、织金、朱砂红、香槟金、象牙白',
    },
  },
  {
    id: 'office',
    label: '都市职场',
    draft: {
      style: '写实',
      name: '沈知意',
      gender: '女',
      age: '27',
      height: '171 cm',
      bodyType: BODY_TYPE_OPTIONS[1],
      appearance:
        '清冷干练御姐骨相，利落眉形与雾面豆沙玫瑰唇；乌黑低丸子盘发配轻盈侧分八字刘海，佩戴极简小号金色耳环。',
      outfit:
        '雾霾蓝精纺羊毛修身一粒扣收腰西装外套（配贝壳扣）；象牙白桑蚕丝立领飘带衬衫；同色高腰后开衩过膝铅笔裙；自然肤色超薄丝袜；裸米色漆皮尖头中细跟高跟鞋。',
      modules: '西装外套 正面、西装外套 背面、内搭衬衫 正面、驳领与纽扣细节、铅笔裙 正面、铅笔裙 背面、尖头高跟鞋、配色色卡',
      palette: '雾霾蓝、象牙白、裸米色、暖金、浅灰蓝',
    },
  },
  {
    id: 'street',
    label: '街头潮酷',
    draft: {
      style: '写实',
      name: '陆野',
      gender: '女',
      age: '22',
      height: '168 cm',
      bodyType: BODY_TYPE_OPTIONS[1],
      appearance:
        '冷飒甜酷小V脸，微微上挑猫系眼线，高级感清冷唇色；黑银极细挑染高层次狼尾锁骨短发，佩戴银色耳骨夹与粗链锁骨链。',
      outfit:
        '水洗做旧黑灰哑光小羊皮短款机车夹克（银色斜拉链）；纯白修身罗纹短内搭；暗灰水洗多袋低腰工装迷你裙配双孔铆钉黑皮带与金属裤链；黑色堆堆袜与八孔厚底马丁靴。',
      modules: '机车皮衣 正面、机车皮衣 背面、金属拉链与皮革细节、工装裙 正面、工装裙 背面、银色配饰细节、厚底马丁靴、配色色卡',
      palette: '水洗炭黑、暗灰、纯白、拉丝银、深黑',
    },
  },
  {
    id: 'fantasy',
    label: '幻想立绘',
    draft: {
      style: '二次元',
      name: '艾莉亚・星语',
      gender: '女',
      age: '21',
      height: '165 cm',
      bodyType: BODY_TYPE_OPTIONS[0],
      appearance:
        '顶级日系 2.5D 商业游戏原画立绘质感（干净赛璐璐与细腻厚涂结合）；银白及腰长直发，耳侧编细发辫配金色星月发饰，澄澈紫罗兰大眼。',
      outfit:
        '深午夜蓝羊毛金线星轨刺绣不对称短斗篷（双层金流苏链扣）；象牙白褶皱立领衬衣；靛蓝星纹高腰百褶短裙配深棕星盘扣腰带；深炭蓝过膝长袜；午夜蓝金扣系带中跟长靴。',
      modules: '星绣斗篷 正面、星绣斗篷 背面、衬衣与领扣细节、百褶裙 正面、百褶裙 背面、星月发饰与刺绣纹理、系带长靴、配色色卡',
      palette: '午夜蓝、香槟金、象牙白、靛蓝、紫罗兰',
    },
  },
  {
    id: 'male_retro',
    label: '法式男主',
    draft: {
      style: '写实',
      name: '顾言辞',
      gender: '男',
      age: '26',
      height: '183 cm',
      bodyType: BODY_TYPE_OPTIONS[4],
      appearance:
        '温润俊朗东亚成年男性，高挺鼻梁与清晰下颌线，保留真实皮肤毛孔与纹理；深黑棕韩系微分碎盖短发，儒雅沉稳。',
      outfit:
        '经典卡其驼色长款双排扣防风风衣（肩章、牛角扣与同色腰带）；深酒红美利奴细羊毛半高领针织衫；炭灰双褶垂感直筒西裤配银扣黑皮带；深黑棕抛光牛皮便士乐福鞋。',
      modules: '风衣 正面、风衣 背面、毛衣 正面、领口与牛角扣细节、西裤 正面、西裤 背面、便士乐福鞋、配色色卡',
      palette: '卡其驼、深酒红、炭灰、黑棕、银灰',
    },
  },
]

export function getTemplateMeta(id: CharacterSheetTemplateId): CharacterSheetTemplateMeta {
  return CHARACTER_SHEET_TEMPLATES.find((t) => t.id === id) ?? CHARACTER_SHEET_TEMPLATES[0]
}

export function draftFromCharacterCard(item: CharacterCardItem, current: CharacterSheetDraft): CharacterSheetDraft {
  const tagItems = (item.标签 || []).filter((s) => s.trim()).slice(0, 3)
  const modules = tagItems.length
    ? `${tagItems[0]} 正面、${tagItems[0]} 背面、${tagItems.slice(1).join('、') || '剪裁与领口细节'}、面料纹理、鞋履与配饰、配色色卡`
    : '套装 正面、套装 背面、剪裁与细节特写、面料材质、配饰与鞋履、配色色卡'

  return {
    ...current,
    style: item.画风 === '二次元' ? '二次元' : '写实',
    name: item.姓名,
    gender: item.性别 === '男' ? '男' : '女',
    age: item.年龄 || '23',
    height: item.身高 || '167 cm',
    bodyType: item.性别 === '男' ? BODY_TYPE_OPTIONS[4] : BODY_TYPE_OPTIONS[0],
    appearance: `${item.发型}；干净自然妆容，保留真实细腻质感。`,
    outfit: `${item.标题}：${item.穿搭摘要}`,
    modules,
    palette: item.色卡.join('、'),
  }
}

function cleanList(raw: string): string[] {
  return raw
    .split(/[、,，\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function buildCharacterSheetPrompt(draft: CharacterSheetDraft, referenceCount = 0): string {
  const isEn = draft.promptLang === 'en'
  const isAnime = draft.style === '二次元'
  const hasRefs = referenceCount > 0
  const meta = getTemplateMeta(draft.template)
  const modules = cleanList(draft.modules)
  const paletteList = cleanList(draft.palette)

  const qualityZh = isAnime
    ? '顶级日系商业游戏 2.5D 原画与角色设定画册质感（精致干净的赛璐璐与细腻厚涂结合，非真实照片），柔和均匀无杂光。'
    : '干净的高端服装目录 / 时尚画册棚拍写实摄影质感，柔和均匀的棚拍光，皮肤保留真实细腻纹理，不做塑料磨皮。'

  const qualityEn = isAnime
    ? 'Top-tier commercial 2.5D Japanese game illustration and artbook character sheet style (clean cel-shading blended with refined painterly lighting, not a real photo), soft even lighting.'
    : 'Clean high-end fashion lookbook / apparel catalog studio photography, soft even studio lighting, authentic natural skin texture without plastic airbrushing.'

  const refRuleZh = hasRefs
    ? `【参考图规则】已提供 ${referenceCount} 张参考图：优先沿用参考图中的人物脸型、五官、肤色、发型与可见穿搭；多张参考图指向同一位角色，以最清晰一致的特征为准，不要复制参考图的背景、水印、文字或原有排版，仅在下方设定基础上补足细节。`
    : '【原创设定】纯原创成年角色，不模仿任何真实明星或受版权保护的角色。'

  const refRuleEn = hasRefs
    ? `[Reference Rules] ${referenceCount} reference image(s) attached: preserve the subject's face shape, facial features, skin tone, hairstyle, and visible outfit details consistently across every view. Do not copy reference backgrounds, text, watermarks, or collage layouts.`
    : '[Original Character] Create a 100% original adult character; do not depict real celebrities or copyrighted IP.'

  const identityZh = [
    `- 性别与年龄：${draft.age || '23'} 岁成年${draft.gender}性，身高 ${draft.height || '167 cm'}`,
    draft.bodyType ? `- 身材比例：${draft.bodyType}` : '',
    draft.appearance.trim() ? `- 外貌与妆发：${draft.appearance.trim()}` : '',
    draft.outfit.trim() ? `- 完整套装穿搭：${draft.outfit.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const identityEn = [
    `- Adult ${draft.gender === '男' ? 'male' : 'female'}, age ${draft.age || '23'}, height ${draft.height || '167 cm'}`,
    draft.bodyType ? `- Body proportions: ${draft.bodyType}` : '',
    draft.appearance.trim() ? `- Face, hair & makeup: ${draft.appearance.trim()}` : '',
    draft.outfit.trim() ? `- Complete outfit & accessories: ${draft.outfit.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  if (draft.template === 'outfit') {
    const modList = modules.length
      ? modules
      : ['上装 正面', '上装 背面', '细节特写', '下装 正面', '下装 背面', '面料材质', '鞋履', '配色色卡']
    const titles = modList.map((m) => `“${m}”`).join('、')

    if (isEn) {
      return [
        `Create a landscape 3:2 (2K HD) adult character outfit reference sheet. ${qualityEn} Seamless warm off-white / light-gray studio backdrop.`,
        '',
        '[Layout]',
        'Left ~55%: full-body standing 3-view turnaround (front, side, back) of the EXACT same character from head to shoes, equal height, relaxed natural stance, both feet on the floor.',
        'Right ~45%: neat thin-bordered grid showing ghost-mannequin garment breakdowns (no human body/plastic mannequin), close-up fabric/hardware details, standalone pair of shoes, and a 5-swatch color palette strip.',
        '',
        refRuleEn,
        '',
        '[Character & Outfit Specification (visual reference only, do not print profile text)]',
        identityEn,
        '',
        `[Right-Side Breakdown Modules (100% consistent with left 3-view)]`,
        modList.map((m) => `- ${m}`).join('\n'),
        paletteList.length ? `- Color palette: 5 clean solid swatches (${paletteList.join(', ')}) with NO text labels.` : '- Color palette: 5 clean solid swatches with NO text labels.',
        '',
        '[Strict Constraints]',
        '- Same person, same face, same hairstyle, same outfit across all three views on the left. No second person, bad hands, or extra limbs.',
        '- All garment breakdowns use a pure floating invisible/ghost mannequin (no mannequin neck, torso, or legs). No body-part close-ups, height rulers, or expression grids.',
        '- Put only a short clean sans-serif title at the top-left of each right-side module; no captions at the bottom of modules, no watermarks, no logos, no garbled text, no handheld props (phones/bags/cups).',
        '- Adult character, fully and tastefully clothed.',
        draft.notes.trim() ? `\n[Additional Notes]\n${draft.notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }

    return [
      `创作一张横版 3:2 的成年原创角色套装参考图，目标 2K 高清；${qualityZh}浅灰暖白无缝背景。`,
      '',
      '【版式】',
      '左侧约 55% 放同一角色的正面、侧面、背面三张完整全身站姿，完整呈现从头顶到鞋底的套装、袜饰与鞋履，三张图等高、站姿自然放松、双脚落地；',
      '右侧约 45% 放同一套装的拆解、局部细节与色卡，排成整齐清晰的细边框模块网格。',
      '',
      refRuleZh,
      '',
      '【角色与穿搭设定（只作为外观依据，文字档案不印在画面）】',
      identityZh,
      '',
      '【右侧拆解模块（必须与左侧穿着完全一致）】',
      modList
        .map((m) =>
          m.includes('色卡')
            ? `- ${m}（5 个干净纯色块${paletteList.length ? `，参考主色：${paletteList.join('、')}` : ''}，色块旁不印文字）`
            : `- ${m}（${isAnime ? '隐形人台立绘展示' : '纯浮空隐形人台展示'}，无人体）`
        )
        .join('\n'),
      '',
      '【严格约束】',
      '- 左侧三张图必须是同一个人的正面、侧面、背面完整全身，同一张脸、同一发型、同一套服装，不得出现第二个人、重复人物、错误手指或多余肢体。',
      '- 右侧只放服装、鞋袜、套装配饰、面料和色卡；服装展示全部采用纯浮空隐形人台（无任何塑料假人躯干、脖颈或腿部）；不要人体比例线稿、身高尺、人体五官或皮肤特写、表情格。',
      `- 每个模块仅保留左上角一个简短清晰的中文无衬线大标题（依次为：${titles}），图片底部不要添加任何注释小字；配色色卡不印文字。`,
      '- 无水印、无 logo、无品牌标、无乱码；不要出现手机、包、杯子、工牌等手持杂物。成年人，完整得体着装。',
      draft.notes.trim() ? `\n【补充生图要求】\n${draft.notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (draft.template === 'lineup') {
    if (isEn) {
      return [
        `Create a landscape 16:9 (2K HD) six-panel white-backdrop character turnaround sheet. ${qualityEn} Pure seamless warm-white backdrop.`,
        '',
        refRuleEn,
        '',
        '[Character Specification]',
        identityEn,
        '',
        '[Six Vertical Panels Left to Right (Zero Text)]',
        '1) Full-body front view: head to shoes, relaxed natural stance, both feet flat on ground.',
        '2) Full-body side profile facing left: complete head-to-toe silhouette, identical person.',
        '3) Full-body back view: full back of head, hair, outfit back, and shoes; do not turn head toward camera.',
        '4) Front head-and-shoulders close-up: clear hairline, eyes, nose, lips, collarbone.',
        '5) Three-quarter head-and-shoulders close-up: same face showing nose bridge, cheekbones, and jawline.',
        '6) Back head-and-shoulders close-up: complete rear hairstyle, parting, and hair ends; do not turn around.',
        '',
        '[Strict Constraints]',
        '- Same person, same face, same hairstyle, same outfit across all 6 panels. Left 3 panels equal width/height; right 3 panels equal height.',
        '- Absolutely NO text, labels, watermarks, logos, borders, titles, or decorative graphics.',
        '- Adult, fully clothed, no second person, no handheld props.',
        draft.notes.trim() ? `\n[Additional Notes]\n${draft.notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }

    return [
      `创作一张横版 16:9 白底六格角色设定图，目标 2K 高清；${qualityZh}纯白无缝背景。`,
      '',
      refRuleZh,
      '',
      '【角色设定（不印在画面）】',
      identityZh,
      '',
      '【六个竖幅从左到右（画面零文字）】',
      '1) 正面全身：完整发顶到鞋底，双脚落地，双臂自然下垂或微离身。',
      '2) 侧面全身：身体朝画面左，完整全身，与正面同一人。',
      '3) 背面全身：完整后脑、背部、腿和鞋底；不要转身看镜头。',
      '4) 正面头部和肩部特写：完整发际线、五官、颈肩和锁骨，正面看镜头。',
      '5) 四分之三侧面头部和肩部特写：同一张脸，清楚展示鼻梁、颧骨和下颌线。',
      '6) 背面头部、后脑和肩部：完整后脑、发缝和发尾，不要转身看镜头。',
      '',
      '【严格约束】',
      '- 左三格等宽等高，右三格略宽等高；所有画面同一个人、同一服装、同一发型、同一肤色。',
      '- 严禁出现任何文字、标签、水印、logo、边框、标题或装饰；不要出现第二个人、错误手指、多余肢体或手持杂物。成年人，完整着装。',
      draft.notes.trim() ? `\n【补充生图要求】\n${draft.notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (draft.template === 'studio') {
    if (isEn) {
      return [
        `Create a landscape 3:2 (2K HD) four-panel gray-studio character casting sheet. ${qualityEn} Clean neutral light-gray seamless studio backdrop.`,
        '',
        refRuleEn,
        '',
        '[Character Specification]',
        identityEn,
        '',
        '[Four Panels Left to Right (Zero Text)]',
        '1) Large portrait close-up (left ~34% width): chest-up three-quarter / front beauty shot highlighting facial bone structure, eyes, hair texture, and expression.',
        '2) Full-body front view: complete head to shoes, relaxed natural stance.',
        '3) Full-body side profile facing left: consistent height and silhouette.',
        '4) Full-body back view: full back hair and outfit details, facing away from camera.',
        '',
        '[Strict Constraints]',
        '- Same person, same hairstyle, same outfit and shoes in all four panels; all three full-body views equal height.',
        '- Absolutely NO text, labels, watermarks, logos, borders, or frames; no handheld props, no second person. Adult, fully clothed.',
        draft.notes.trim() ? `\n[Additional Notes]\n${draft.notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }

    return [
      `创作一张横版 3:2 灰棚四格角色选角参考图，目标 2K 高清；${qualityZh}中性浅灰无缝摄影棚背景。`,
      '',
      refRuleZh,
      '',
      '【角色设定（不印在画面）】',
      identityZh,
      '',
      '【四个面板从左到右（画面零文字）】',
      '1) 左侧大特写（约占 34% 宽度）：胸以上人像大特写，清晰呈现五官骨相、眼神、妆容与发丝质感。',
      '2) 正面全身站姿：头顶到鞋底完整入画，自然放松站姿。',
      '3) 侧面全身站姿：身体朝画面左，与正面等高、同一人同一穿搭。',
      '4) 背面全身站姿：完整展示后脑发尾与服装背面剪裁，不转身看镜头。',
      '',
      '【严格约束】',
      '- 四个画面必须是完全同一位角色、同一套穿搭与发型，右侧三张全身等高对齐。',
      '- 严禁出现任何文字、标签、水印、logo、边框或杂物；不要第二个人、错误手指或多余肢体。成年人，完整着装。',
      draft.notes.trim() ? `\n【补充生图要求】\n${draft.notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  // classic 4:3 sheet
  const profileItemsZh = [
    draft.name && `姓名：${draft.name}`,
    `性别：${draft.gender}`,
    draft.age && `年龄：${draft.age}`,
    draft.height && `身高：${draft.height}`,
    draft.region && `地区：${draft.region}`,
    draft.occupation && `职业：${draft.occupation}`,
    draft.hobbies && `爱好：${draft.hobbies}`,
    draft.personality && `性格：${draft.personality}`,
  ].filter(Boolean)

  const profileItemsEn = [
    draft.name && `Name: ${draft.name}`,
    `Gender: ${draft.gender === '男' ? 'Male' : 'Female'}`,
    draft.age && `Age: ${draft.age}`,
    draft.height && `Height: ${draft.height}`,
    draft.region && `Region: ${draft.region}`,
    draft.occupation && `Occupation: ${draft.occupation}`,
    draft.hobbies && `Hobbies: ${draft.hobbies}`,
    draft.personality && `Personality: ${draft.personality}`,
  ].filter(Boolean)

  if (isEn) {
    return [
      `Create a landscape 4:3 (2K HD) classic game character reference sheet. ${qualityEn} Clean warm off-white editorial sheet layout.`,
      '',
      refRuleEn,
      '',
      '[Profile Sidebar (printed neatly in clean typography on the far left)]',
      profileItemsEn.join('\n'),
      '',
      '[Visual Specification]',
      identityEn,
      '',
      '[Sheet Layout]',
      '- Left column: clean character profile card (name header + structured fields above) plus a 5-swatch color palette.',
      '- Center area: full-body front, side, and back 3-view standing turnaround of the exact same character at equal height.',
      '- Right column: 3 neat detail frames (front & 3/4 head expressions + key outfit/accessory close-up).',
      '',
      '[Strict Constraints]',
      '- Exact same face, bone structure, hairstyle, skin tone, and outfit across all panels.',
      '- Clean minimal typography with zero gibberish, watermarks, or brand logos; adult, fully clothed, no handheld props.',
      draft.notes.trim() ? `\n[Additional Notes]\n${draft.notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  return [
    `创作一张横版 4:3 经典角色设定表（${meta.aspectRatio}），目标 2K 高清；${qualityZh}暖白杂志画册质感版面。`,
    '',
    refRuleZh,
    '',
    '【左侧角色档案栏（用简洁清晰的无衬线中文排版印在最左列）】',
    profileItemsZh.join('\n'),
    '',
    '【角色外观与穿搭设定】',
    identityZh,
    '',
    '【版面排布】',
    '- 左列：简洁的角色档案卡（角色姓名大标题 + 上方基础信息）与 5 色主色色卡。',
    '- 中间主区：同一角色的正面、侧面、背面三张完整全身等高站姿（完整呈现头顶到鞋底）。',
    '- 右列：3 个整齐细节框（正面表情特写、四分之三侧脸特写、核心服饰/配饰细节特写）。',
    '',
    '【严格约束】',
    '- 所有画面必须是完全同一个人，同一张脸、同一发型、同一肤色、同一套穿搭。',
    '- 文字清晰工整零乱码，不要水印、logo、多余杂物、第二个人或错误手指；成年人，完整着装。',
    draft.notes.trim() ? `\n【补充生图要求】\n${draft.notes.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}
