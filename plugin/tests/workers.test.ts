import { expect, test } from 'claude-code/testing'
import { decideWorker, higher, type WorkersCfg } from '../hooks/workers'

const CFG: WorkersCfg = {
  'roblox-coder': { floor: 'haiku', default: 'sonnet', risky: 'opus' },
  'roblox-tester': { floor: 'haiku', default: 'sonnet' },
  'roblox-reviewer': { floor: 'opus', default: 'opus', risky: 'opus' },
  'roblox-ui-builder': { floor: 'opus', default: 'opus' },
  'vault-scribe': { floor: 'haiku', default: 'haiku' },
}

test('unknown role is left alone', () => {
  expect(decideWorker('general-purpose', 'anything', CFG, 'apply')).toBe(null)
})

test('mode off returns nothing', () => {
  expect(decideWorker('roblox-coder', 'rename foo', CFG, 'off')).toBe(null)
})

test('observe records the choice but does not apply it', () => {
  const d = decideWorker('roblox-coder', 'implement the hover feature', CFG, 'observe')
  expect(d?.chosen).toBe('sonnet')
  expect(d?.apply).toBe(false)
})

test('apply flags the decision for the spawn override', () => {
  const d = decideWorker('roblox-coder', 'implement the hover feature', CFG, 'apply')
  expect(d?.apply).toBe(true)
})

test('plain feature brief uses the default', () => {
  const d = decideWorker('roblox-coder', 'add a hover tooltip to the crate card', CFG, 'apply')
  expect(d?.chosen).toBe('sonnet')
})

test('mechanical brief may drop to the floor', () => {
  const d = decideWorker('roblox-coder', 'rename the variable coinsPerSecond to rate in Shop.luau', CFG, 'apply')
  expect(d?.chosen).toBe('haiku')
})

test('risk words block the drop and raise to risky', () => {
  // "rename" is mechanical, but the brief touches the RemoteEvent that decides cash
  const d = decideWorker('roblox-coder', 'rename the RemoteEvent argument that sets coins', CFG, 'apply')
  expect(d?.chosen).toBe('opus')
})

test('a retry raises the coder to risky', () => {
  const d = decideWorker('roblox-coder', 'fix loop: the test still fails on the same error', CFG, 'apply')
  expect(d?.chosen).toBe('opus')
})

test('reviewer never drops below its floor, even on easy briefs', () => {
  const d = decideWorker('roblox-reviewer', 'just a quick typo check, one line', CFG, 'apply')
  expect(d?.chosen).toBe('opus')
})

test('UI builder keeps the Opus floor even on a mechanical brief', () => {
  const d = decideWorker('roblox-ui-builder', 'rename the frame, one line', CFG, 'apply')
  expect(d?.chosen).toBe('opus')
})

test('tester may use haiku for a sync-only brief', () => {
  const d = decideWorker('roblox-tester', 'sync only, verify the checksum', CFG, 'apply')
  expect(d?.chosen).toBe('haiku')
})

test('tester on a full play-test stays on sonnet', () => {
  const d = decideWorker('roblox-tester', 'sync, play-test the shop and report console errors', CFG, 'apply')
  expect(d?.chosen).toBe('sonnet')
})

test('higher picks the stronger model and never lowers', () => {
  expect(higher('sonnet', 'opus')).toBe('opus')
  expect(higher('opus', 'sonnet')).toBe('opus')
})
