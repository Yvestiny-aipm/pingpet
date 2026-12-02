/**
 * 官方内置形象固定顺序（R2）。
 * catalog 必须按这个顺序展示：前 12 个官方内置，后面再接用户本地导入。
 */
export const OFFICIAL_PET_IDS = [
  'dafeiyu',
  'gpt',
  'grok',
  'gemini',
  'kimi',
  'qianwen',
  'seed',
  'naibao',
  'claude',
  'mimo',
  'zhipu',
  'llama'
] as const

/** 兜底宠物 id：任何找不到宠物的场景都回落到它 */
export const FALLBACK_PET_ID = 'naibao'
