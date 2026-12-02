import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

export interface PetdexCleanupOptions {
  legacyPetdexRoot: string
  importedPacksRoot: string
  selectedPetId: string
  fallbackPetId: string
  hasPetById: (petId: string) => boolean
}

export interface PetdexCleanupResult {
  removedLegacyRoot: boolean
  removedImportedPackIds: string[]
  removedPetIds: string[]
  selectedPetId: string
  fallbackApplied: boolean
  errors: string[]
}

function safeReaddir(dir: string): string[] {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

function isPetdexImportedManifest(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const obj = raw as Record<string, unknown>
  const candidates = [obj.source, obj.installSource, obj.origin, obj.provider, obj.format]
  return candidates.some((v) => typeof v === 'string' && v.toLowerCase().includes('petdex'))
}

export function runPetdexCleanupMigration(options: PetdexCleanupOptions): PetdexCleanupResult {
  const errors: string[] = []
  const removedImportedPackIds: string[] = []
  const removedPetIds = new Set<string>()
  let removedLegacyRoot = false

  try {
    if (existsSync(options.legacyPetdexRoot)) {
      for (const entry of safeReaddir(options.legacyPetdexRoot)) {
        const abs = join(options.legacyPetdexRoot, entry)
        try {
          if (statSync(abs).isDirectory()) removedPetIds.add(entry)
        } catch {
          /* ignore */
        }
      }
      rmSync(options.legacyPetdexRoot, { recursive: true, force: true })
      removedLegacyRoot = true
    }
  } catch (err) {
    errors.push(`删除 legacy petdex 目录失败: ${err instanceof Error ? err.message : String(err)}`)
  }

  try {
    for (const entry of safeReaddir(options.importedPacksRoot)) {
      const packDir = join(options.importedPacksRoot, entry)
      let isDir = false
      try {
        isDir = statSync(packDir).isDirectory()
      } catch {
        isDir = false
      }
      if (!isDir) continue
      const manifestPath = join(packDir, 'manifest.json')
      try {
        const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as unknown
        if (!isPetdexImportedManifest(parsed)) continue
        rmSync(packDir, { recursive: true, force: true })
        removedImportedPackIds.push(entry)
        removedPetIds.add(entry)
      } catch {
        // manifest 不存在/不可读/非 json 都跳过：避免误删用户手工导入的包
      }
    }
  } catch (err) {
    errors.push(`清理 imported 目录中的 PetDex 包失败: ${err instanceof Error ? err.message : String(err)}`)
  }

  const selectedWasRemoved = removedPetIds.has(options.selectedPetId)
  const selectedMissing = !options.hasPetById(options.selectedPetId)
  const fallbackApplied = selectedWasRemoved || selectedMissing

  return {
    removedLegacyRoot,
    removedImportedPackIds,
    removedPetIds: [...removedPetIds],
    selectedPetId: fallbackApplied ? options.fallbackPetId : options.selectedPetId,
    fallbackApplied,
    errors
  }
}
