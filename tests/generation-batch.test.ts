import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GenerationBatch, type BatchProgress, type GenerationOutcome } from '../src/lib/generationBatch'

test('a batch runs one request at a time even on repeated clicks', async () => {
  let calls = 0
  let pending = 0
  let peak = 0
  const updates: (BatchProgress | null)[] = []
  const batch = new GenerationBatch(8, async () => {
    calls++
    peak = Math.max(peak, ++pending)
    await Promise.resolve()
    pending--
    return 'saved'
  }, (update) => updates.push(update))
  await Promise.all([batch.run(), batch.run()])
  await batch.run()
  assert.equal(calls, 8)
  assert.equal(peak, 1)
  assert.deepEqual(updates.map((item) => item?.saved), [0, 1, 2, 3, 4, 5, 6, 7, undefined])
})

test('pause and cancel let the current save finish without submitting another image', async () => {
  let saved = 0
  const updates: (BatchProgress | null)[] = []
  const batch = new GenerationBatch(4, async () => {
    await Promise.resolve()
    saved++
    return 'saved'
  }, (update) => updates.push(update))
  const first = batch.run()
  batch.pause()
  await first
  assert.deepEqual(updates.at(-1), { status: 'paused', saved: 1, total: 4 })
  const second = batch.run()
  batch.cancel()
  await second
  await batch.run()
  assert.equal(saved, 2)
  assert.equal(updates.at(-1), null)
})

test('a failed image waits for manual retry and completed images stay saved', async () => {
  const results: GenerationOutcome[] = ['saved', 'failed', 'saved']
  const updates: (BatchProgress | null)[] = []
  const batch = new GenerationBatch(2, async () => results.shift()!, (update) => updates.push(update))
  await batch.run()
  assert.deepEqual(updates.at(-1), { status: 'failed', saved: 1, total: 2 })
  assert.equal(results.length, 1)
  await batch.run()
  assert.equal(results.length, 0)
  assert.equal(updates.at(-1), null)
})

test('a pending remote task stops the queue and cannot be resubmitted by resuming it', async () => {
  let calls = 0
  const batch = new GenerationBatch(4, async () => {
    calls++
    return 'stop'
  }, () => {})
  await batch.run()
  await batch.run()
  assert.equal(calls, 1)
})
