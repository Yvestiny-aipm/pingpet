import { describe, expect, it } from 'vitest'
import type { AgentMonitorEvent } from '@shared/types'
import { MONITOR_LOG_MAX, MonitorLog } from './monitorLog'

const ev: AgentMonitorEvent = {
  id: 'x',
  source: 'cursor',
  env: 'desktop',
  sessionKey: 'cursor:s1',
  kind: 'done',
  message: '',
  timestampMs: 0
}

describe('MonitorLog', () => {
  it(`只留最近 ${MONITOR_LOG_MAX} 条，新的在前`, () => {
    const log = new MonitorLog(() => 0)
    for (let i = 0; i < MONITOR_LOG_MAX + 5; i++) log.presented(ev, `第${i}条`, 'notified')
    const list = log.list()
    expect(list).toHaveLength(MONITOR_LOG_MAX)
    expect(list[0].text).toBe(`第${MONITOR_LOG_MAX + 4}条`)
  })

  it('跳过原因翻译成大白话', () => {
    const log = new MonitorLog(() => 0)
    log.fromTrace({ type: 'skipped', event: ev, reason: 'no_working' }, () => 'Cursor 这一轮结束了')
    expect(log.list()[0]).toMatchObject({ outcome: 'skipped', note: '没看到它开始干活', text: 'Cursor 这一轮结束了' })
  })

  it('启动行不带来源', () => {
    const log = new MonitorLog(() => 0)
    log.fromTrace({ type: 'primed', count: 7 }, () => '')
    expect(log.list()[0]).toMatchObject({ source: null, text: '开始监控：已记下 7 条旧记录，不提醒' })
  })

  it('清空', () => {
    const log = new MonitorLog(() => 0)
    log.presented(ev, 'a', 'notified')
    log.clear()
    expect(log.list()).toEqual([])
  })
})
