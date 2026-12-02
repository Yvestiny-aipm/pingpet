import {
  AGENT_EVENT_FRESH_MS,
  AGENT_POLL_INTERVAL_MS,
  AGENT_SEEN_IDS_MAX,
  AGENT_SESSION_EXPIRE_MS
} from '@shared/defaults'
import type {
  AgentEnv,
  AgentEventKind,
  AgentMonitorEvent,
  AgentMonitorStatus,
  AgentSource,
  CodexDerivedState,
  CodexStateMigration
} from '@shared/types'
import { AGENT_SOURCE_IDS } from '@shared/agents'
import {
  CodexSessionShadow,
  listCodexSessionFiles,
  type CodexSessionShadowOptions,
  type CodexShadowCallbackMeta
} from './codexShadow'
import type { CodexLegacyDiagnosticDraft } from './codexShadowLog'
import { AGENT_SCANNERS } from './scanners'

/** 单家 Agent 的监控配置 */
export interface AgentSourceConfig {
  enabled: boolean
  /** 监控哪些环境（terminal/vscode/desktop）；空集 = 该家不监控（等于关） */
  envs: AgentEnv[]
}

/**
 * monitor 对外配置：从当前设置读取，设置变化时整体重启。
 *
 * v0.3.3 去掉了总开关：每家一个开关 + 一个环境集合，某家开关开但环境集合为空 = 那家不监控。
 * 全部都不监控 = 完全不轮询（纯陪伴）。
 *
 * v0.6.2 由四组手写字段改成按来源索引，这样加一家 Agent 不用再动 monitor 一行。
 */
export type MonitorConfig = Record<AgentSource, AgentSourceConfig>

export interface AgentMonitorOptions {
  /** 影子观察测试/诊断选项。不改变 onEvent 语义。 */
  shadow?: CodexSessionShadowOptions
}

/** monitor 依赖注入：时间源可注入以便测试；事件回调交给 main 派发副作用 */
/**
 * 监控记录（开发版诊断）的原始线索。只说「monitor 这一层发生了什么」，
 * 真正有没有弹出气泡由 main 在展示环节补记。
 */
export type MonitorTrace =
  | { type: 'primed'; count: number }
  | { type: 'working_started'; event: AgentMonitorEvent }
  | { type: 'skipped'; event: AgentMonitorEvent; reason: MonitorSkipReason }

/** monitor 层没交给 onEvent 的原因 */
export type MonitorSkipReason = 'no_working' | 'freshness' | 'env'

export interface MonitorDeps {
  now(): number
  onEvent(event: AgentMonitorEvent): void
  /** 可选诊断日志（写文件用），不注入则不记 */
  log?(message: string): void
  /**
   * Codex 影子状态只读出口。只供日志、测试和对照诊断。
   * 不得接到桌宠动作、气泡或声音；不得改写 onEvent 语义。
   */
  onCodexState?(
    state: CodexDerivedState,
    migration?: CodexStateMigration,
    meta?: CodexShadowCallbackMeta
  ): void
  /**
   * 旧路径事件的只读诊断副本。在决定是否调用 onEvent 之后、实际 onEvent 之前记录；
   * 被 freshness/env/dedup/prime 忽略时也可记录。失败不得影响 onEvent。
   */
  onLegacyDiagnostic?(draft: CodexLegacyDiagnosticDraft): void
  /**
   * Cursor 主进程是否在运行。undefined = 当前平台不启用进程兜底。
   * 只用于「最后状态仍是 working，但进程已退出且没写 turn_ended」的强制退出/崩溃场景。
   */
  isCursorRunning?(): boolean | undefined
  /** 监控记录线索。只读，失败不得影响 onEvent；不注入则不记 */
  onTrace?(trace: MonitorTrace): void
}

/** 简易稳定字符串哈希（djb2），用于事件去重 id，不追求密码学强度 */
function hashString(str: string): string {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = (h * 33) ^ str.charCodeAt(i)
  }
  return (h >>> 0).toString(36)
}

function eventId(e: AgentMonitorEvent): string {
  return `${e.source}:${e.rawPath ?? ''}:${e.timestampMs}:${e.kind}:${hashString(e.message)}`
}

const TERMINAL_KINDS: ReadonlySet<AgentEventKind> = new Set<AgentEventKind>([
  'done',
  'needs_attention',
  'failed'
])

/** 进程消失后等待一小段，避免 Cursor 重启 / 终端写入 turn_ended 的竞态造成误报。 */
const CURSOR_PROCESS_EXIT_GRACE_MS = 2_000

export class AgentMonitor {
  private config: MonitorConfig
  private readonly deps: MonitorDeps

  private timer: ReturnType<typeof setInterval> | null = null
  private primed = false
  /** 已处理过的事件 id（去重）。用 Set + 插入序数组维护上限 */
  private readonly seenIds = new Set<string>()
  private readonly seenOrder: string[] = []
  /** 每个 session 最近一次出现 working 的时间；终态提醒需先见过 working */
  private readonly workingSeenAt = new Map<string, number>()
  /** 活跃会话：sessionKey -> {source, lastSeenAt} */
  private readonly activeSessions = new Map<string, { source: AgentSource; lastSeenAt: number }>()
  /** 每个会话最近一次事件 kind：进程兜底只对仍处于 working 的 Cursor 会话生效。 */
  private readonly lastKindBySession = new Map<string, AgentEventKind>()
  /** 仍处于 working 的会话最近一条事件，进程退出时用它补环境 / 路径 / 会话信息。 */
  private readonly lastWorkingEventBySession = new Map<string, AgentMonitorEvent>()
  /** null = 还没建立基线；false = 上次看到未运行；true = 上次看到运行中。 */
  private cursorWasRunning: boolean | null = null
  private cursorExitPendingAt: number | null = null

  private lastCheckedAt: number | null = null
  private lastEvent: AgentMonitorEvent | null = null
  private lastError: string | null = null
  private readonly codexShadow: CodexSessionShadow
  private legacyDiagSeq = 0
  private readonly legacyDiagSeen = new Set<string>()
  /** prime 阶段登记的事件数，供监控记录写一行「已记下 N 条旧记录」 */
  private primeCount = 0
  /** 被新鲜度 / 环境过滤掉的终态每秒都会重新扫到：同一条只记一次 */
  private readonly tracedSkipIds = new Set<string>()

  constructor(config: MonitorConfig, deps: MonitorDeps, options: AgentMonitorOptions = {}) {
    this.config = config
    this.deps = deps
    this.codexShadow = new CodexSessionShadow(options.shadow)
  }

  /** 某家是否真的在监控：开关开 且 至少选了一个环境 */
  private isActive(source: AgentSource): boolean {
    const c = this.config[source]
    return c.enabled && c.envs.length > 0
  }

  /** 有没有任何一家在监控 */
  private anyActive(): boolean {
    return AGENT_SOURCE_IDS.some((source) => this.isActive(source))
  }

  start(): void {
    this.stop()
    // 全都不监控（关掉 / 环境全不选）= 纯陪伴，不起轮询
    if (!this.anyActive()) return
    // 首轮 prime：把已有旧事件标记为 seen，避免启动后弹一堆历史提醒
    this.primed = false
    this.primeCount = 0
    this.codexShadow.clear()
    this.lastKindBySession.clear()
    this.lastWorkingEventBySession.clear()
    this.cursorWasRunning = null
    this.cursorExitPendingAt = null
    this.tick()
    this.timer = setInterval(() => this.tick(), AGENT_POLL_INTERVAL_MS)
  }

  /** 立刻扫描一轮。start() 已包含首轮；后续追加内容用这个，避免再次 start() 把影子游标清掉。 */
  scanNow(): void {
    if (!this.anyActive()) return
    this.tick()
  }

  /** 只读影子快照，供测试和对照诊断。不改变用户可见行为。 */
  getCodexShadowSnapshots() {
    return this.codexShadow.snapshots()
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  /** 设置变化时用新配置重启（例如关掉某个来源） */
  updateConfig(config: MonitorConfig): void {
    this.config = config
    this.start()
  }

  getStatus(): AgentMonitorStatus {
    const now = this.deps.now()
    const active = [...this.activeSessions.entries()]
      .filter(([, v]) => now - v.lastSeenAt <= AGENT_SESSION_EXPIRE_MS)
      .map(([sessionKey, v]) => ({ source: v.source, sessionKey, lastSeenAt: v.lastSeenAt }))
    return {
      enabled: this.anyActive(),
      lastEvent: this.lastEvent,
      activeSessions: active,
      lastCheckedAt: this.lastCheckedAt,
      error: this.lastError
    }
  }

  /** 事件是否通过「按环境」过滤：看它所属 source 的环境集合是否包含它的 env */
  private passesEnvFilter(e: AgentMonitorEvent): boolean {
    return this.config[e.source].envs.includes(e.env)
  }

  /**
   * 把一条事件送入统一处理链路。真实扫描和 dev 模拟都走这里。
   * @param fromScan true=来自轮询扫描（受 prime 影响）；false=来自 dev 模拟（总是派发）
   */
  ingest(raw: AgentMonitorEvent, fromScan: boolean): void {
    const event: AgentMonitorEvent = { ...raw, id: raw.id || eventId(raw) }
    const log = this.deps.log

    // 去重：处理过就跳过（无论是否弹过气泡，只认"已处理"）
    if (this.seenIds.has(event.id)) {
      if (log && TERMINAL_KINDS.has(event.kind)) {
        log(`SKIP seen: ${event.source}/${event.env}/${event.kind} key=${event.sessionKey}`)
      }
      if (this.primed) this.emitLegacyDiagnostic(event, { dispatched: false, ignoredBy: ['dedup'] })
      return
    }

    const wasWorking = this.lastKindBySession.get(event.sessionKey) === 'working'

    // 更新 working 记录 & 活跃会话
    if (event.kind === 'working') {
      this.workingSeenAt.set(event.sessionKey, event.timestampMs)
    }
    this.activeSessions.set(event.sessionKey, {
      source: event.source,
      lastSeenAt: event.timestampMs
    })
    this.lastKindBySession.set(event.sessionKey, event.kind)
    if (event.kind === 'working') {
      this.lastWorkingEventBySession.set(event.sessionKey, event)
    } else {
      this.lastWorkingEventBySession.delete(event.sessionKey)
    }

    this.markSeen(event.id)

    // prime 阶段（首轮扫描）：只登记 seen，不派发，避免历史刷屏
    if (fromScan && !this.primed) {
      this.primeCount += 1
      if (log && TERMINAL_KINDS.has(event.kind)) {
        log(`SKIP prime: ${event.source}/${event.env}/${event.kind} key=${event.sessionKey}`)
      }
      return
    }

    // 终态提醒规则：done/needs_attention/failed 只在该 session 近期出现过 working 才提醒。
    // dev 模拟(fromScan=false)不受此限，方便单独验证。
    if (fromScan && TERMINAL_KINDS.has(event.kind)) {
      const workingAt = this.workingSeenAt.get(event.sessionKey)
      if (workingAt === undefined) {
        if (log) log(`SKIP no-working: ${event.source}/${event.env}/${event.kind} key=${event.sessionKey}`)
        this.emitLegacyDiagnostic(event, { dispatched: false, ignoredBy: ['no_working'] })
        this.trace({ type: 'skipped', event, reason: 'no_working' })
        return
      }
    }

    if (log && TERMINAL_KINDS.has(event.kind)) {
      log(`NOTIFY: ${event.source}/${event.env}/${event.kind} key=${event.sessionKey}`)
    }
    // 只在「从停着变成干活」时记一次，持续干活的每秒心跳不记
    if (event.kind === 'working' && !wasWorking) this.trace({ type: 'working_started', event })
    this.emitLegacyDiagnostic(event, { dispatched: true, ignoredBy: [] })
    this.lastEvent = event
    this.deps.onEvent(event)
  }

  /**
   * 方案 A：只把 source=codex 的旧事件交给 Codex 诊断回调。
   * 其他 Agent 的 onEvent 行为不变，也不写入 codex-legacy.jsonl。
   * 诊断写入失败不得影响 onEvent / lastEvent。prime 历史不写。
   */
  private emitLegacyDiagnostic(
    event: AgentMonitorEvent,
    info: { dispatched: boolean; ignoredBy: string[] }
  ): void {
    if (event.source !== 'codex') return
    if (!this.deps.onLegacyDiagnostic) return
    const observationId = `legacy:${event.id}`
    if (this.legacyDiagSeen.has(observationId)) return
    this.legacyDiagSeen.add(observationId)
    this.legacyDiagSeq += 1
    try {
      this.deps.onLegacyDiagnostic({
        observationId,
        seq: this.legacyDiagSeq,
        observedAt: this.deps.now(),
        eventTime: event.timestampMs,
        source: event.source,
        env: event.env,
        legacyKind: event.kind,
        rawPath: event.rawPath,
        sessionKey: event.sessionKey,
        dispatched: info.dispatched,
        ignoredBy: info.ignoredBy,
        productionVisible: info.dispatched && info.ignoredBy.length === 0
      })
    } catch {
      /* 诊断回调失败不得改变 onEvent 行为 */
    }
  }

  private trace(t: MonitorTrace): void {
    if (!this.deps.onTrace) return
    try {
      this.deps.onTrace(t)
    } catch {
      /* 记录失败不得影响监控 */
    }
  }

  private markSeen(id: string): void {
    this.seenIds.add(id)
    this.seenOrder.push(id)
    while (this.seenOrder.length > AGENT_SEEN_IDS_MAX) {
      const oldest = this.seenOrder.shift()
      if (oldest !== undefined) this.seenIds.delete(oldest)
    }
  }

  private tick(): void {
    const now = this.deps.now()
    this.lastCheckedAt = now
    this.lastError = null
    const emitCodexShadow = this.primed

    try {
      const events: AgentMonitorEvent[] = []
      for (const source of AGENT_SOURCE_IDS) {
        if (this.isActive(source)) events.push(...AGENT_SCANNERS[source](now))
      }

      // 只处理最近 AGENT_EVENT_FRESH_MS 内、且通过「按环境过滤」的事件（老日志/未勾选的环境忽略）。
      // 时间戳缺失(=now)的会被保留，靠 seenIds 去重防重复。
      const annotated = events.map((raw) => {
        const event: AgentMonitorEvent = { ...raw, id: raw.id || eventId(raw) }
        const ignoredBy: string[] = []
        if (now - event.timestampMs > AGENT_EVENT_FRESH_MS) ignoredBy.push('freshness')
        if (!this.passesEnvFilter(event)) ignoredBy.push('env')
        return { event, ignoredBy }
      })
      if (this.primed) {
        for (const row of annotated) {
          if (row.ignoredBy.length) {
            this.emitLegacyDiagnostic(row.event, { dispatched: false, ignoredBy: row.ignoredBy })
            // 已经处理过（提醒过）的终态过了新鲜窗口也会被过滤，那不是「没提醒」，不记
            if (
              TERMINAL_KINDS.has(row.event.kind) &&
              !this.seenIds.has(row.event.id) &&
              !this.tracedSkipIds.has(row.event.id)
            ) {
              this.tracedSkipIds.add(row.event.id)
              if (this.tracedSkipIds.size > AGENT_SEEN_IDS_MAX) this.tracedSkipIds.clear()
              this.trace({
                type: 'skipped',
                event: row.event,
                reason: row.ignoredBy.includes('env') ? 'env' : 'freshness'
              })
            }
          }
        }
      }
      const fresh = annotated.filter((row) => row.ignoredBy.length === 0).map((row) => row.event)
      // 诊断：本轮扫到的终态事件，被 FRESH / env 过滤前后的情况
      const log = this.deps.log
      if (log) {
        const terms = events.filter((e) => TERMINAL_KINDS.has(e.kind))
        if (terms.length > 0) {
          const staleN = terms.filter((e) => now - e.timestampMs > AGENT_EVENT_FRESH_MS).length
          const envCutN = terms.filter((e) => !this.passesEnvFilter(e)).length
          log(
            `tick: 终态${terms.length}条 [${terms.map((e) => `${e.env}/${e.kind}/${Math.round((now - e.timestampMs) / 1000)}s`).join(',')}] 过期${staleN} env过滤${envCutN}`
          )
        }
      }
      // 按时间正序处理，保证同一 session 的 working 先于终态被登记
      fresh.sort((a, b) => a.timestampMs - b.timestampMs)

      for (const e of fresh) this.ingest(e, true)
    } catch (err) {
      // 解析/IO 异常绝不冒泡，只记录到 status
      this.lastError = err instanceof Error ? err.message : String(err)
    }

    try {
      if (this.isActive('codex')) {
        this.codexShadow.observe(listCodexSessionFiles(now), now, {
          emitCallbacks: emitCodexShadow,
          onState: this.deps.onCodexState
        })
      }
    } catch (err) {
      this.deps.log?.(
        `codex shadow: ${err instanceof Error ? err.message : String(err)}`
      )
    } finally {
      // 首轮结束后解除 prime，之后的新事件才真正提醒
      if (!this.primed) this.trace({ type: 'primed', count: this.primeCount })
      this.primed = true
    }

    try {
      this.checkCursorProcessExit(now)
    } catch (err) {
      this.deps.log?.(
        `cursor process probe: ${err instanceof Error ? err.message : String(err)}`
      )
    }
  }

  /**
   * Cursor 强制退出 / 崩溃兜底。
   *
   * 只有同时满足以下条件才补一条 interrupted：
   * - 上一次观察时 Cursor 主进程在运行，这一次不在了；
   * - 某个 Cursor desktop 会话最近状态仍是 working（没收到 turn_ended）；
   * - 该会话仍在 AGENT_SESSION_EXPIRE_MS 内，且通过当前环境过滤。
   *
   * 进程消失后等 CURSOR_PROCESS_EXIT_GRACE_MS，给文件系统最后一个 turn_ended 写入留时间；
   * 如果这期间收到终态，candidate 消失，不会误报「中断」。
   */
  private checkCursorProcessExit(now: number): void {
    if (!this.isActive('cursor')) return
    const probe = this.deps.isCursorRunning
    if (!probe) return
    const running = probe()
    if (running === undefined) return

    if (running) {
      this.cursorWasRunning = true
      this.cursorExitPendingAt = null
      return
    }

    if (this.cursorWasRunning === null) {
      this.cursorWasRunning = false
      return
    }

    // 刚刚从 running -> not running：先记下待确认时间，不立即弹。
    if (this.cursorWasRunning) {
      this.cursorWasRunning = false
      const candidate = this.pickCursorExitCandidate(now)
      if (!candidate) {
        this.cursorExitPendingAt = null
        return
      }
      this.cursorExitPendingAt = now
      return
    }

    if (this.cursorExitPendingAt === null) return

    const candidate = this.pickCursorExitCandidate(now)
    if (!candidate) {
      // 等待期间 turn_ended 到了，或会话已经不再 working / 超过活跃窗口。
      this.cursorExitPendingAt = null
      return
    }
    if (now - this.cursorExitPendingAt < CURSOR_PROCESS_EXIT_GRACE_MS) return

    this.cursorExitPendingAt = null
    this.ingest(
      {
        id: `cursor:process-exit:${candidate.sessionKey}:${candidate.lastSeenAt}`,
        source: 'cursor',
        env: candidate.event.env,
        sessionKey: candidate.sessionKey,
        kind: 'failed',
        message: 'Cursor 已退出，任务可能中断',
        timestampMs: now,
        rawPath: candidate.event.rawPath,
        reason: 'interrupted',
        detail:
          candidate.count > 1
            ? `Cursor 进程已退出，未检测到 turn_ended；还有 ${candidate.count - 1} 个 Cursor 会话可能中断`
            : 'Cursor 进程已退出，未检测到 turn_ended'
      },
      true
    )
  }

  private pickCursorExitCandidate(now: number): {
    sessionKey: string
    lastSeenAt: number
    event: AgentMonitorEvent
    count: number
  } | null {
    const candidates: Array<{
      sessionKey: string
      lastSeenAt: number
      event: AgentMonitorEvent
    }> = []

    for (const [sessionKey, info] of this.activeSessions) {
      if (info.source !== 'cursor') continue
      if (now - info.lastSeenAt > AGENT_SESSION_EXPIRE_MS) continue
      if (this.lastKindBySession.get(sessionKey) !== 'working') continue
      const workingEvent = this.lastWorkingEventBySession.get(sessionKey)
      if (!workingEvent || workingEvent.env !== 'desktop') continue
      if (!this.passesEnvFilter(workingEvent)) continue
      candidates.push({ sessionKey, lastSeenAt: info.lastSeenAt, event: workingEvent })
    }

    if (candidates.length === 0) return null
    candidates.sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    return { ...candidates[0], count: candidates.length }
  }
}
