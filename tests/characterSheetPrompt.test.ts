import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCharacterSheetPrompt,
  CHARACTER_SHEET_TEMPLATES,
  DEFAULT_CHARACTER_DRAFT,
} from '../src/lib/characterSheetPrompt'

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
  }
})

test('reference-conditioned prompts mention reference image count and identity consistency', () => {
  const zh = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: 'outfit', promptLang: 'zh' }, 2)
  const en = buildCharacterSheetPrompt({ ...DEFAULT_CHARACTER_DRAFT, template: 'lineup', promptLang: 'en' }, 3)
  assert.ok(zh.includes('2 张参考图'))
  assert.ok(en.includes('3 reference image(s)'))
  assert.ok(en.includes('Zero Text'))
})
