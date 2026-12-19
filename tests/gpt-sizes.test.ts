import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeGptSize, GPT_RATIOS, resolveGptSize, sizeForRatio, STANDARD_SIZES } from '../src/lib/gptImageSizes'
import { mergeStoredConfig } from '../src/store/studioConfig'

test('all 21 presets round-trip and preserve the selected aspect ratio', () => {
  const seen = new Set<string>()
  for (const ratio of GPT_RATIOS) {
    const [x, y] = ratio.split(':').map(Number)
    for (const resolution of ['1K', '2K', '4K']) {
      const size = sizeForRatio(ratio, resolution)
      const [width, height] = size.split('x').map(Number)
      assert.equal(width * y, height * x)
      assert.deepEqual(describeGptSize(size), { ratio, resolution })
      seen.add(size)
    }
  }
  assert.equal(seen.size, 21)
  assert.equal(sizeForRatio('9:16', '4K'), '2160x3840')
  assert.equal(sizeForRatio('2:3', '2K'), '2048x3072')
})

test('saved sizes survive a reload, including the original portrait and landscape choices', () => {
  assert.equal(mergeStoredConfig({}).gptParams.size, '768x1024')
  for (const size of [...STANDARD_SIZES, '2880x2880'] as const) {
    const restored = mergeStoredConfig({ gptParams: { size } }).gptParams.size
    assert.equal(resolveGptSize('gpt-image-2', restored), size)
  }
  assert.equal(sizeForRatio('2:3', 'standard'), '1024x1536')
  assert.equal(sizeForRatio('3:2', 'standard'), '1536x1024')
  assert.equal(sizeForRatio('16:9', 'standard'), '1280x720')
  assert.equal(resolveGptSize('gpt-image-1-mini-2025-10-06', '2880x2880'), 'auto')
})
