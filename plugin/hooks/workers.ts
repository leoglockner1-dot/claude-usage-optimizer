// Worker routing: picks the model for a subagent with a fixed role (Roblox lead-agent setup:
// roblox-coder, roblox-tester, roblox-reviewer, roblox-ui-builder, blender-artist, vault-scribe).
// Pure function. Design notes: vault "01 - AI Model Manager/Architecture/Worker Routing.md".
//
// Rules, in order:
//   1. `floor` is the lowest model this role may ever run on. Quality line, never crossed.
//   2. `default` is the normal model. Easy briefs (no risk words) may drop to `floor`.
//   3. Risk words or a retry raise the role to `risky` (never below `default`).
//   4. Explicit `model` on the Agent call always wins: the caller chose, we only record.
// Mode `observe` records the decision and changes nothing. `apply` overrides the spawn model.

export type WorkerRule = { floor: string; default: string; risky?: string }
export type WorkersCfg = Record<string, WorkerRule>
export type WorkerMode = 'observe' | 'apply' | 'off'

export type WorkerDecision = { role: string; chosen: string; reason: string; apply: boolean }

// Words that mean the brief touches server authority, data, money or the exploit surface.
export const RISK = /\b(remote ?(event|function)s?|datastore|purchases?|devproducts?|gamepass\w*|cash|coins?|currency|luck|odds|rarity|economy|exploit\w*|security|server[- ]authority|validat\w+|anti-?cheat|pcall|session lock|monetiz\w*)\b/i
// Words that mean this is a second attempt at something that already failed.
export const RETRY = /\b(fix loop|retry|second attempt|round 2|still (fails?|broken|wrong)|failed again|error persists|same error)\b/i
// Words that mean the brief is mechanical. Only used to drop to `floor`, never below it.
export const EASY = /\b(rename|typo|checksum only|sync only|just sync|comment|one[- ]line|single[- ]line|format(ting)?)\b/i

const MODEL_RANK: Record<string, number> = { haiku: 1, sonnet: 2, opus: 3, fable: 4 }

export function modelRank(model: string): number {
  return MODEL_RANK[model] ?? 0
}

export function higher(a: string, b: string): string {
  return modelRank(b) > modelRank(a) ? b : a
}

export function decideWorker(role: string, brief: string, cfg: WorkersCfg, mode: WorkerMode): WorkerDecision | null {
  if (mode === 'off') return null
  const rule = cfg[role]
  if (!rule || !MODEL_RANK[rule.floor] || !MODEL_RANK[rule.default]) return null

  const apply = mode === 'apply'
  const risky = rule.risky && MODEL_RANK[rule.risky] ? rule.risky : null

  let chosen = rule.default
  let reason = `${role} default ${rule.default}`
  if (risky && RISK.test(brief)) {
    chosen = higher(rule.default, risky)
    reason = `${role} risk words → ${chosen}`
  } else if (risky && RETRY.test(brief)) {
    chosen = higher(rule.default, risky)
    reason = `${role} retry → ${chosen}`
  } else if (EASY.test(brief) && modelRank(rule.floor) < modelRank(rule.default)) {
    chosen = rule.floor
    reason = `${role} mechanical brief → floor ${rule.floor}`
  }
  // Floor is absolute: no path above may end below it.
  chosen = higher(chosen, rule.floor)
  return { role, chosen, reason, apply }
}
