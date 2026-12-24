import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  BODY_TYPE_OPTIONS,
  buildCharacterSheetPrompt,
  CHARACTER_SHEET_PRESETS,
  CHARACTER_SHEET_TEMPLATES,
  DEFAULT_CHARACTER_DRAFT,
  DEFAULT_CHARACTER_DRAFT_EN,
  draftFromCharacterCard,
  getPresetDraft,
  translateBodyTypeToEn,
} from '../src/lib/characterSheetPrompt'
import type { CharacterCardItem } from '../src/types/gallery'

const CJK_RE = /[\u4e00-\u9fff]/
const ROOT = join(import.meta.dirname, '..')

test('all 4 character sheet templates generate non-empty Chinese and English prompts', () => {
  for (const tpl of CHARACTER_SHEET_TEMPLATES) {
    const zh = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: tpl.id, promptLang: 'zh' }, 0)
    const en = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: tpl.id, promptLang: 'en' }, 0)
    assert.ok(zh.length > 150, `zh prompt too short for ${tpl.id}`)
    assert.ok(en.length > 150, `en prompt too short for ${tpl.id}`)
    assert.ok(zh.includes(tpl.aspectRatio), `zh prompt missing aspect ratio for ${tpl.id}`)
    assert.ok(en.includes(tpl.aspectRatio), `en prompt missing aspect ratio for ${tpl.id}`)
    assert.ok(zh.includes('纯原创'), `0-ref zh prompt should mark original character for ${tpl.id}`)
    assert.ok(en.includes('original adult character'), `0-ref en prompt should mark original character for ${tpl.id}`)
    assert.equal(CJK_RE.test(en), false, `en prompt for ${tpl.id} leaked CJK: ${en}`)
  }
})

test('reference-conditioned prompts mention reference image count and identity consistency', () => {
  const zh = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: 'outfit', promptLang: 'zh' }, 2)
  const en = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: 'lineup', promptLang: 'en' }, 3)
  assert.ok(zh.includes('2 张参考图'))
  assert.ok(en.includes('3 reference image(s)'))
  assert.ok(en.includes('Zero Text'))
  assert.equal(CJK_RE.test(en), false)
})

test('EN prompt translates all BODY_TYPE_OPTIONS, presets, and character-card seeds without CJK (#77)', () => {
  for (const opt of BODY_TYPE_OPTIONS) {
    const enBody = translateBodyTypeToEn(opt)
    assert.ok(enBody.length > 10)
    assert.equal(CJK_RE.test(enBody), false, `bodyType not translated: ${opt} -> ${enBody}`)
  }

  for (const preset of CHARACTER_SHEET_PRESETS) {
    const draft = { ...DEFAULT_CHARACTER_DRAFT_EN, ...getPresetDraft(preset, 'en'), promptLang: 'en' as const }
    const prompt = buildCharacterSheetPrompt(draft, 0)
    assert.equal(CJK_RE.test(prompt), false, `preset ${preset.id} EN prompt leaked CJK`)
  }

  const chars = JSON.parse(readFileSync(join(ROOT, 'data/character-zh.json'), 'utf8')) as CharacterCardItem[]
  const enChars = JSON.parse(readFileSync(join(ROOT, 'data/i18n/en/characters.json'), 'utf8')) as Record<
    string,
    { name: string; title: string; hair: string; summary: string }
  >
  const enTerms = JSON.parse(readFileSync(join(ROOT, 'data/i18n/en/terms.json'), 'utf8')) as Record<string, string>

  for (const card of [chars[0], chars[407], chars[450], chars[874]]) {
    for (const tpl of CHARACTER_SHEET_TEMPLATES) {
      const seeded = draftFromCharacterCard(
        card,
        { ...DEFAULT_CHARACTER_DRAFT_EN, template: tpl.id, promptLang: 'en' },
        { character: enChars[card.id], terms: enTerms },
      )
      const prompt = buildCharacterSheetPrompt(seeded, 0)
      assert.equal(CJK_RE.test(prompt), false, `card ${card.id} (${tpl.id}) EN prompt leaked CJK:\n${prompt}`)
    }
  }
})
