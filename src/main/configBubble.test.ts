import { describe, expect, it } from 'vitest'
import type { AgentMonitorEvent } from '@shared/types'
import { buildAgentBubbleText } from './config'

const base: AgentMonitorEvent = {
  id: 'x',
  source: 'claude',
  env: 'terminal',
  sessionKey: 'claude:s',
  kind: 'needs_attention',
  message: '',
  timestampMs: 0,
  reason: 'needs_input'
}

describe('卡住等你的气泡文案', () => {
  it('等你回答：首行说在等你回答，第二行是问题', () => {
    expect(buildAgentBubbleText({ ...base, waitingFor: 'answer', detail: '要删掉吗？' })).toBe(
      'Claude Code 在等你回答 🙋\n要删掉吗？'
    )
  })

  it('等你确认计划', () => {
    expect(buildAgentBubbleText({ ...base, waitingFor: 'plan' })).toBe('Claude Code 写好计划了，等你确认 🙋')
  })

  it('文字判断出的需要你，沿用原文案', () => {
    expect(buildAgentBubbleText({ ...base, detail: '是否允许运行 npm test' })).toBe(
      'Claude Code 需要你处理一下 🙋\n是否允许运行 npm test'
    )
  })
})
