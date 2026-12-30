import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  addToPoseCart,
  isExactPoseMatch,
  matchesPoseQuery,
  moveInPoseCart,
  parsePoseCode,
  poseCartCopyText,
  poseCode,
  poseCodesAllAngles,
  removeFromPoseCart,
} from '../src/lib/poseCode'
import type { PoseItem } from '../src/types/gallery'

const ROOT = join(import.meta.dirname, '..')
const items = JSON.parse(readFileSync(join(ROOT, 'data/pose-zh.json'), 'utf8')) as PoseItem[]

test('four systems P001 get distinct three-part codes', () => {
  const p001 = items.filter((x) => x.姿势编号 === 'P001' && x.角度 === '仰视')
  assert.equal(p001.length, 4)
  assert.deepEqual(p001.map(poseCode).sort(), ['BZ-P001-YS', 'SB-P001-YS', 'SR-P001-YS', 'XG-P001-YS'])
})

test('every pose code in the dataset is unique', () => {
  const codes = items.map(poseCode)
  assert.equal(new Set(codes).size, items.length)
})

test('all-angles codes come in fixed angle order', () => {
  const group = items.filter((x) => x.体系 === '全身单人・性感系' && x.姿势编号 === 'P001')
  assert.deepEqual(poseCodesAllAngles(group), [
    'XG-P001-ZM',
    'XG-P001-FS',
    'XG-P001-YS',
    'XG-P001-CM',
    'XG-P001-XC',
  ])
})

test('search is case-insensitive and backward compatible', () => {
  const target = items.find((x) => x.id === 'full_sexy_P001_low')!
  assert.equal(matchesPoseQuery(target, 'xg-p001-ys'), true)
  assert.equal(matchesPoseQuery(target, 'XGP001YS'), true)
  assert.equal(matchesPoseQuery(target, 'full_sexy_P001_low'), true)
  assert.equal(matchesPoseQuery(target, 'bz-p001-ys'), false)
  // 旧编号 P001 命中四个分区
  const oldHits = items.filter((x) => x.角度 === '仰视' && matchesPoseQuery(x, 'P001'))
  assert.equal(oldHits.length, 4)
  assert.equal(isExactPoseMatch(target, 'xg-p001-ys'), true)
  assert.equal(isExactPoseMatch(target, 'P001'), false)
  assert.deepEqual(parsePoseCode('sb-p010-zm'), { prefix: 'SB', number: 'P010', suffix: 'ZM' })
  assert.equal(parsePoseCode('P001'), null)
})

test('cart dedupes, reorders, removes and copies one code per line', () => {
  const a = items.find((x) => x.id === 'full_sexy_P001_low')!
  const b = items.find((x) => x.id === 'full_sexy_P003_low')!
  let cart = addToPoseCart([], a)
  cart = addToPoseCart(cart, a)
  assert.equal(cart.length, 1)
  cart = addToPoseCart(cart, b)
  assert.equal(poseCartCopyText(cart), 'XG-P001-YS\nXG-P003-YS')
  cart = moveInPoseCart(cart, 1, 0)
  assert.equal(poseCartCopyText(cart), 'XG-P003-YS\nXG-P001-YS')
  cart = removeFromPoseCart(cart, a.id)
  assert.deepEqual(cart.map((x) => x.id), [b.id])
})
