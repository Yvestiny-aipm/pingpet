import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import {
  AGENT_EVENT_FRESH_MS,
  AGENT_FILE_FRESH_MS,
  AGENT_MAX_FILES_PER_SOURCE,
  AGENT_SCAN_MAX_DEPTH,
  AGENT_TAIL_BYTES
} from '@shared/defaults'
import type { AgentEnv, AgentEventKind, AgentMonitorEvent, AgentStopReason } from '@shared/types'
import { classifyStopText } from './classify'
import { findRecentFiles } from './findFiles'
import { readJsonlTail } from './readJsonl'

/** Claude Code 项目会话根目录 */
export function claudeProjectsRoot(): string {
  return join(homedir(), '.claude', 'projects')
}

/** 从 assistant message 的 content 数组里抽出所有 text，合并成一段文本 */
function extractAssistantText(message: Record<string, unknown>): string {
  const content = message.content
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const item of content) {
    if (item && typeof item === 'object') {
      const it = item as Record<string, unknown>
      if (it.type === 'text' && typeof it.text === 'string') parts.push(it.text)
    }
  }
  return parts.join('\n')
}

function getTimestampMs(line: Record<string, unknown>): number {
  const raw = line.timestamp
  if (typeof raw === 'string') {
    const t = Date.parse(raw)
    if (Number.isFinite(t)) return t
  }
  return 0
}

/**
 * 从 Claude jsonl 行里的 entrypoint 字段推断运行环境。
 * 实测取值：cli / sdk-cli → terminal，claude-vscode → vscode，claude-desktop → desktop。
 * 读不到时返回 null（由调用方兜底为 terminal）。
 */
function entrypointToEnv(entrypoint: unknown): AgentEnv | null {
  if (typeof entrypoint !== 'string') return null
  if (entrypoint === 'claude-vscode') return 'vscode'
  if (entrypoint === 'claude-desktop') return 'desktop'
  if (entrypoint === 'cli' || entrypoint === 'sdk-cli') return 'terminal'
  // 其它未知 entrypoint：保守归终端档
  return 'terminal'
}

/**
 * 会话标识：优先用行里的 sessionId（同一会话跨文件也能关联），
 * 拿不到就退回「项目目录名/文件名」。
 */
function sessionKeyFor(filePath: string, line: Record<string, unknown>): string {
  const sid = line.sessionId
  if (typeof sid === 'string' && sid) return `claude:${sid}`
  return `claude:${basename(dirname(filePath))}/${basename(filePath)}`
}

/** 把任意 error 字段压成一句可读 detail，最多 120 字符 */
function errorDetail(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const text = raw.replace(/\s+/g, ' ').trim()
  return text ? text.slice(0, 120) : undefined
}

/** API 错误正在自动重试时不是终态；重试耗尽后才提醒。 */
function isRetryScheduled(line: Record<string, unknown>): boolean {
  const attempt = typeof line.retryAttempt === 'number' ? line.retryAttempt : undefined
  const max = typeof line.maxRetries === 'number' ? line.maxRetries : undefined
  if (attempt !== undefined && max !== undefined && attempt < max) return true
  return typeof line.retryInMs === 'number' && line.retryInMs > 0
}

/**
 * 这条 assistant 消息是不是调了「卡住等你」的工具：
 *   AskUserQuestion = 弹选项等你回答；ExitPlanMode = 计划写好等你批准。
 * 本机样本 100 次 AskUserQuestion（2026-11-08）。别的工具调用一律算干活。
 */
function claudeWaitingTool(
  message: Record<string, unknown>
): { waitingFor: 'answer' | 'plan'; detail?: string } | null {
  const content = message.content
  if (!Array.isArray(content)) return null
  for (const item of content) {
    if (!item || typeof item !== 'object') continue
    const it = item as Record<string, unknown>
    if (it.type !== 'tool_use') continue
    const input = it.input && typeof it.input === 'object' ? (it.input as Record<string, unknown>) : {}
    if (it.name === 'AskUserQuestion') {
      const questions = Array.isArray(input.questions) ? input.questions : []
      const first = questions[0] as Record<string, unknown> | undefined
      const q = typeof first?.question === 'string' ? first.question.replace(/\s+/g, ' ').trim() : ''
      const more = questions.length > 1 ? `（共 ${questions.length} 个问题）` : ''
      return { waitingFor: 'answer', detail: q ? `${q.slice(0, 80)}${more}` : undefined }
    }
    if (it.name === 'ExitPlanMode') return { waitingFor: 'plan' }
  }
  return null
}

/** 主会话 assistant 行的 message.id（子 Agent 行不参与合并） */
function assistantMessageId(line: Record<string, unknown>): string | null {
  if (line.type !== 'assistant' || line.isSidechain === true) return null
  const message = line.message
  if (!message || typeof message !== 'object') return null
  const id = (message as Record<string, unknown>).id
  return typeof id === 'string' && id ? id : null
}

function parseClaudeFile(filePath: string, nowMs: number): AgentMonitorEvent[] {
  const lines = readJsonlTail(filePath, AGENT_TAIL_BYTES)
  const events: AgentMonitorEvent[] = []

  // 会话级环境：entrypoint 逐行都带，取 tail 里能读到的最后一个；读不到兜底 terminal
  let env: AgentEnv = 'terminal'
  for (const line of lines) {
    if (line.isSidechain === true) continue
    const ep = entrypointToEnv(line.entrypoint)
    if (ep) env = ep
  }

  // tail 里的历史回合事件必然过期、必然被 monitor 丢弃，提前跳过省掉后面的文本分类开销
  const oldestMs = nowMs - AGENT_EVENT_FRESH_MS

  // Claude Code 把一条模型回复按内容块拆成多行写（先 thinking、再 text / tool_use），
  // 每行都带同一个 message.id 和同一个 stop_reason（2026-11-08 实测）。逐行判定会把
  // 一次 end_turn 报成两次。所以同一 message.id 只在最后一行判定，内容块合并起来看。
  const lastLineOfMessage = new Map<string, number>()
  const mergedContent = new Map<string, unknown[]>()
  lines.forEach((line, index) => {
    const id = assistantMessageId(line)
    if (!id) return
    lastLineOfMessage.set(id, index)
    const content = (line.message as Record<string, unknown>).content
    mergedContent.set(id, [...(mergedContent.get(id) ?? []), ...(Array.isArray(content) ? content : [])])
  })

  for (const [index, line] of lines.entries()) {
    // 子 Agent 的回合结束不代表用户主任务结束；与 Cursor 的 subagents/ 同理。
    if (line.isSidechain === true) continue

    const type = line.type
    const messageId = assistantMessageId(line)
    if (messageId && lastLineOfMessage.get(messageId) !== index) continue
    const rawMessage =
      line.message && typeof line.message === 'object'
        ? (line.message as Record<string, unknown>)
        : {}
    const message = messageId ? { ...rawMessage, content: mergedContent.get(messageId) } : rawMessage
    const tsMs = getTimestampMs(line) || nowMs
    if (tsMs < oldestMs) continue
    const sessionKey = sessionKeyFor(filePath, line)
    const body = extractAssistantText(message)

    let kind: AgentEventKind | null = null
    let text = ''
    let reason: AgentStopReason | undefined
    let detail: string | undefined
    let waitingFor: AgentMonitorEvent['waitingFor']

    if (type === 'assistant') {
      // API 错误是结构化终态，优先级高于 stop_reason。
      if (line.isApiErrorMessage === true || typeof line.error === 'string') {
        kind = 'failed'
        reason = 'error'
        detail = errorDetail(line.error) ?? (body ? body.slice(0, 120) : 'Claude API 返回错误')
        text = body.slice(0, 200)
      } else {
        const stopReason = message.stop_reason
        const waiting = stopReason === 'tool_use' ? claudeWaitingTool(message) : null
        if (waiting) {
          // 调的是提问 / 计划确认工具：工具不会自己返回，Claude 卡住等你。
          kind = 'needs_attention'
          reason = 'needs_input'
          waitingFor = waiting.waitingFor
          detail = waiting.detail
          text = waiting.detail ?? ''
        } else if (stopReason === 'tool_use') {
          // 仍在调工具 = 正在干活。发 working 事件让宠物切 thinking，但不会弹气泡。
          kind = 'working'
          text = 'Claude Code 正在处理任务'
        } else if (stopReason === 'end_turn' || stopReason === 'stop_sequence') {
          // 回合结束。文本只用于判断“是否在等用户”，不把关键词升级成成功/失败。
          const classified = classifyStopText(body)
          if (classified?.kind === 'needs_attention') {
            kind = 'needs_attention'
            reason = 'needs_input'
            detail = classified.detail
          } else {
            kind = 'done'
            reason = 'completed'
          }
          text = body.slice(0, 200)
        } else if (stopReason === 'max_tokens') {
          kind = 'failed'
          reason = 'error'
          detail = '输出被截断（max_tokens）'
          text = body.slice(0, 200)
        }
      }
    } else if (type === 'system' && (line.subtype === 'api_error' || line.level === 'error')) {
      // 自动重试中的 api_error 不是终态；重试耗尽后才提醒。
      if (isRetryScheduled(line)) {
        kind = 'working'
        text = 'Claude Code 正在重试 API 请求'
      } else {
        kind = 'failed'
        reason = 'error'
        detail = errorDetail(line.error) ?? 'Claude API 请求失败'
      }
    } else if (type === 'user') {
      // 用户刚发出指令 / 回合推进：视为 working（不弹气泡，只让宠物切 thinking）。
      // 不认 last-prompt：它没有 timestamp，会被当成「此刻」每秒重报 working，
      // 让刚结束的会话在之后几分钟里一直显示思考中（2026-11-08 实测）。
      kind = 'working'
      text = 'Claude Code 正在处理任务'
    }

    if (kind) {
      events.push({
        // 稳定去重：assistant 用 message.id（同一回复拆成的多行算一条），其余用行 uuid，
        // 都缺失时交给 Monitor 生成。
        id: messageId
          ? `claude:msg:${messageId}`
          : typeof line.uuid === 'string' && line.uuid
            ? `claude:${line.uuid}`
            : '',
        source: 'claude',
        env,
        sessionKey,
        kind,
        message: text,
        timestampMs: tsMs,
        rawPath: filePath,
        reason,
        detail,
        waitingFor
      })
    }
  }

  return events
}

export function scanClaude(nowMs: number): AgentMonitorEvent[] {
  const files = findRecentFiles(
    claudeProjectsRoot(),
    ['.jsonl'],
    AGENT_MAX_FILES_PER_SOURCE,
    AGENT_SCAN_MAX_DEPTH,
    { minMtimeMs: nowMs - AGENT_FILE_FRESH_MS }
  )
  const all: AgentMonitorEvent[] = []
  for (const f of files) {
    all.push(...parseClaudeFile(f, nowMs))
  }
  return all
}
