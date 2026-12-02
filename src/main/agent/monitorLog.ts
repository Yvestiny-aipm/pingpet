import type { AgentMonitorEvent, MonitorLogEntry } from '@shared/types'
import type { MonitorTrace } from './monitor'

/** 只留最近这么多条；重启 PingPet 即清空，不落盘 */
export const MONITOR_LOG_MAX = 30

const SKIP_REASON_TEXT: Record<Extract<MonitorTrace, { type: 'skipped' }>['reason'], string> = {
  no_working: '没看到它开始干活',
  freshness: '记录太旧',
  env: '这个环境没勾选'
}

/**
 * 监控记录（开发版诊断）。用来在真机测试时看清「为什么弹了 / 为什么没弹」，
 * 打包版不注入，也不展示。
 */
export class MonitorLog {
  private entries: MonitorLogEntry[] = []
  private seq = 0

  constructor(private readonly now: () => number = Date.now) {}

  /** 新的在前 */
  list(): MonitorLogEntry[] {
    return [...this.entries]
  }

  clear(): void {
    this.entries = []
  }

  /** monitor 层的线索：启动、开始干活、没交给展示环节的终态 */
  fromTrace(trace: MonitorTrace, terminalText: (event: AgentMonitorEvent) => string): void {
    if (trace.type === 'primed') {
      this.add({
        source: null,
        env: null,
        text: `开始监控：已记下 ${trace.count} 条旧记录，不提醒`,
        outcome: 'info'
      })
      return
    }
    if (trace.type === 'working_started') {
      this.add({ source: trace.event.source, env: trace.event.env, text: '开始干活', outcome: 'info' })
      return
    }
    this.add({
      source: trace.event.source,
      env: trace.event.env,
      text: terminalText(trace.event),
      outcome: 'skipped',
      note: SKIP_REASON_TEXT[trace.reason]
    })
  }

  /** 展示环节的结果：弹了，或者因为桌宠隐藏 / 展示规则没弹 */
  presented(event: AgentMonitorEvent, text: string, outcome: 'notified' | 'skipped', note?: string): void {
    this.add({ source: event.source, env: event.env, text, outcome, note })
  }

  private add(entry: Omit<MonitorLogEntry, 'seq' | 'at'>): void {
    this.seq += 1
    this.entries.unshift({ ...entry, seq: this.seq, at: this.now() })
    if (this.entries.length > MONITOR_LOG_MAX) this.entries.length = MONITOR_LOG_MAX
  }
}
