import { inflateRawSync } from 'node:zlib'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { spriteImportedDir, spriteImportedRoot } from './paths'

export type SpriteImportResult =
  | { ok: true; petId: string; name: string }
  | { ok: false; error: string }

function normalizeId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

function tryReaddir(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

function uniqueId(base: string): string {
  const safe = normalizeId(base) || 'pet'
  mkdirSync(spriteImportedRoot(), { recursive: true })
  const existing = new Set(tryReaddir(spriteImportedRoot()))
  if (!existing.has(safe)) return safe
  for (let i = 2; i < 1000; i++) {
    const c = `${safe}-${i}`
    if (!existing.has(c)) return c
  }
  return `${safe}-x`
}

function locatePackRoot(dir: string): string | null {
  const hasHere =
    existsSync(join(dir, 'pet.json')) ||
    existsSync(join(dir, 'spritesheet.webp')) ||
    existsSync(join(dir, 'spritesheet.png')) ||
    existsSync(join(dir, 'sprite.webp'))
  if (hasHere) return dir
  let entries: string[] = []
  try {
    entries = readdirSync(dir)
  } catch {
    return null
  }
  const dirs = entries.filter((e) => {
    try {
      return statSync(join(dir, e)).isDirectory() && !e.startsWith('.') && e !== '__MACOSX'
    } catch {
      return false
    }
  })
  if (dirs.length === 1) return locatePackRoot(join(dir, dirs[0]))
  return null
}

function findSpriteName(root: string): string | null {
  for (const n of ['spritesheet.webp', 'spritesheet.png', 'sprite.webp', 'sprite.png']) {
    if (existsSync(join(root, n))) return n
  }
  return null
}

function installFromRoot(root: string): SpriteImportResult {
  const spriteName = findSpriteName(root)
  if (!spriteName) return { ok: false, error: '没找到 spritesheet（需要 .webp 或 .png 精灵图）' }

  let manifest: Record<string, unknown> = {}
  const petJson = join(root, 'pet.json')
  if (existsSync(petJson)) {
    try {
      const p = JSON.parse(readFileSync(petJson, 'utf8'))
      if (p && typeof p === 'object' && !Array.isArray(p)) manifest = p as Record<string, unknown>
    } catch {
      /* ignore */
    }
  }

  const rawId =
    (typeof manifest.id === 'string' && manifest.id) ||
    (typeof manifest.slug === 'string' && manifest.slug) ||
    (typeof manifest.displayName === 'string' && manifest.displayName) ||
    basename(root)
  const petId = uniqueId(String(rawId))
  const name =
    (typeof manifest.displayName === 'string' && manifest.displayName.trim()) ||
    (typeof manifest.name === 'string' && manifest.name.trim()) ||
    petId

  const target = spriteImportedDir(petId)
  try {
    mkdirSync(target, { recursive: true })
    const ext = extname(spriteName).toLowerCase() === '.png' ? '.png' : '.webp'
    const targetSprite = `spritesheet${ext}`
    cpSync(join(root, spriteName), join(target, targetSprite))
    writeFileSync(
      join(target, 'pet.json'),
      JSON.stringify(
        {
          id: petId,
          displayName: name,
          description: typeof manifest.description === 'string' ? manifest.description : '',
          spritesheetPath: targetSprite,
          source: 'imported'
        },
        null,
        2
      ),
      'utf8'
    )
    return { ok: true, petId, name }
  } catch (err) {
    try {
      if (existsSync(target)) rmSync(target, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
    return { ok: false, error: `导入失败：${err instanceof Error ? err.message : String(err)}` }
  }
}

export function importSpriteFromDir(srcDir: string): SpriteImportResult {
  const root = locatePackRoot(srcDir)
  if (!root) return { ok: false, error: '这个文件夹里没有 spritesheet 精灵图，不是可导入的皮肤包' }
  return installFromRoot(root)
}

export function importSpriteFromZip(zipPath: string): SpriteImportResult {
  let files: Array<{ name: string; data: Buffer }>
  try {
    files = unzip(readFileSync(zipPath))
  } catch (err) {
    return { ok: false, error: `zip 解压失败：${err instanceof Error ? err.message : String(err)}` }
  }
  const workspace = join(spriteImportedRoot(), `.stage-${Date.now().toString(36)}`)
  try {
    mkdirSync(workspace, { recursive: true })
    for (const f of files) {
      if (f.name.endsWith('/') || f.name.includes('__MACOSX/')) continue
      const target = resolve(workspace, f.name)
      if (!target.startsWith(resolve(workspace))) continue
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, f.data)
    }
    const root = locatePackRoot(workspace)
    if (!root) return { ok: false, error: 'zip 里没有 spritesheet 精灵图，不是可导入的皮肤包' }
    return installFromRoot(root)
  } catch (err) {
    return { ok: false, error: `导入失败：${err instanceof Error ? err.message : String(err)}` }
  } finally {
    try {
      if (existsSync(workspace)) rmSync(workspace, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
}

function findEndOfCentralDirectory(data: Buffer): number {
  for (let i = data.length - 22; i >= 0; i--) {
    if (data.readUInt32LE(i) === 0x06054b50) return i
  }
  return -1
}

function unzip(data: Buffer): Array<{ name: string; data: Buffer }> {
  const eocd = findEndOfCentralDirectory(data)
  if (eocd < 0) throw new Error('不是有效的 zip')
  const entryCount = data.readUInt16LE(eocd + 10)
  let cursor = data.readUInt32LE(eocd + 16)
  const out: Array<{ name: string; data: Buffer }> = []
  for (let i = 0; i < entryCount; i++) {
    if (data.readUInt32LE(cursor) !== 0x02014b50) break
    const method = data.readUInt16LE(cursor + 10)
    const compressedSize = data.readUInt32LE(cursor + 20)
    const nameLength = data.readUInt16LE(cursor + 28)
    const extraLength = data.readUInt16LE(cursor + 30)
    const commentLength = data.readUInt16LE(cursor + 32)
    const localOffset = data.readUInt32LE(cursor + 42)
    const name = data.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8')
    if (!name.includes('__MACOSX/')) {
      const localNameLength = data.readUInt16LE(localOffset + 26)
      const localExtraLength = data.readUInt16LE(localOffset + 28)
      const fileStart = localOffset + 30 + localNameLength + localExtraLength
      const compressed = data.subarray(fileStart, fileStart + compressedSize)
      if (method !== 0 && method !== 8) throw new Error(`不支持的压缩方式 ${method}`)
      out.push({ name, data: method === 0 ? compressed : inflateRawSync(compressed) })
    }
    cursor += 46 + nameLength + extraLength + commentLength
  }
  return out
}
