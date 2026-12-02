import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import { runPetdexCleanupMigration } from './petdexCleanupMigration'

function makeTempRoot(label: string): string {
  const root = join(tmpdir(), `pingpet-${label}-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  mkdirSync(root, { recursive: true })
  return root
}

describe('runPetdexCleanupMigration', () => {
  it('删除 legacy petdex 目录和 imported 中标记为 petdex 的包，并把选中宠物回落到 fallback', () => {
    const root = makeTempRoot('cleanup')
    const legacyRoot = join(root, 'pet-packs', 'petdex')
    const importedRoot = join(root, 'pet-packs', 'imported')
    const keptPack = join(importedRoot, 'my-pack')
    const petdexPack = join(importedRoot, 'charles')
    const legacyPet = join(legacyRoot, 'heimerdinger')

    mkdirSync(keptPack, { recursive: true })
    mkdirSync(petdexPack, { recursive: true })
    mkdirSync(legacyPet, { recursive: true })

    writeFileSync(
      join(keptPack, 'manifest.json'),
      JSON.stringify({ id: 'my-pack', name: 'mine', states: { idle: 'idle.png' } }),
      'utf8'
    )
    writeFileSync(
      join(petdexPack, 'manifest.json'),
      JSON.stringify({ id: 'charles', name: 'Charles', source: 'petdex' }),
      'utf8'
    )

    const result = runPetdexCleanupMigration({
      legacyPetdexRoot: legacyRoot,
      importedPacksRoot: importedRoot,
      selectedPetId: 'heimerdinger',
      fallbackPetId: 'naibao',
      hasPetById: (petId) => petId === 'my-pack' || petId === 'naibao'
    })

    expect(result.removedLegacyRoot).toBe(true)
    expect(result.removedImportedPackIds).toEqual(['charles'])
    expect(result.removedPetIds.sort()).toEqual(['charles', 'heimerdinger'])
    expect(result.selectedPetId).toBe('naibao')
    expect(result.fallbackApplied).toBe(true)
    expect(result.errors).toEqual([])

    rmSync(root, { recursive: true, force: true })
  })

  it('幂等：目录不存在时不报错，且选中合法宠物不回落', () => {
    const root = makeTempRoot('idempotent')
    const legacyRoot = join(root, 'pet-packs', 'petdex')
    const importedRoot = join(root, 'pet-packs', 'imported')

    const result = runPetdexCleanupMigration({
      legacyPetdexRoot: legacyRoot,
      importedPacksRoot: importedRoot,
      selectedPetId: 'naibao',
      fallbackPetId: 'naibao',
      hasPetById: (petId) => petId === 'naibao'
    })

    expect(result.removedLegacyRoot).toBe(false)
    expect(result.removedImportedPackIds).toEqual([])
    expect(result.removedPetIds).toEqual([])
    expect(result.selectedPetId).toBe('naibao')
    expect(result.fallbackApplied).toBe(false)
    expect(result.errors).toEqual([])

    rmSync(root, { recursive: true, force: true })
  })

  it.each(['dango', 'pudding', 'momo', 'petdex-cat', 'not-exists-id'])(
    '老用户选中 %s 时会自动回落到 naibao',
    (selectedPetId) => {
      const root = makeTempRoot('fallback-old-id')
      const legacyRoot = join(root, 'pet-packs', 'petdex')
      const importedRoot = join(root, 'pet-packs', 'imported')

      const result = runPetdexCleanupMigration({
        legacyPetdexRoot: legacyRoot,
        importedPacksRoot: importedRoot,
        selectedPetId,
        fallbackPetId: 'naibao',
        hasPetById: (petId) => petId === 'naibao' || petId === 'gpt'
      })

      expect(result.selectedPetId).toBe('naibao')
      expect(result.fallbackApplied).toBe(true)
      expect(result.errors).toEqual([])

      rmSync(root, { recursive: true, force: true })
    }
  )
})
