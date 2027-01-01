import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Rolldown } from 'tsdown'

const NAME = 'THIRD-PARTY-LICENSES.txt'

/**
 * Writes the license of every package whose code is copied into the output, as their licenses ask.
 * `copied` holds the folders of packages that are copied as plain files, unseen by the bundler.
 */
export function thirdPartyLicenses(copied: string[] = []): Rolldown.Plugin {
  return {
    name: 'third-party-licenses',
    generateBundle(_options, bundle) {
      const folders = new Set(copied)
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.fileName.endsWith('.js')) continue
        for (const [id, { renderedLength }] of Object.entries(chunk.modules)) {
          // Windows separates folders with a backslash.
          const path = id.replaceAll('\\', '/')
          const folder = /^\0?(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1]
          if (folder && renderedLength) folders.add(folder)
        }
      }
      const notices = [...folders].map((folder) => {
        const { name, version, license } = JSON.parse(
          readFileSync(join(folder, 'package.json'), 'utf8'),
        )
        const file = readdirSync(folder).find((entry) => /^licen[cs]e/i.test(entry))
        if (!file) throw new Error(`No license file in ${folder}`)
        return `${name} ${version} (${license})\n\n${readFileSync(join(folder, file), 'utf8').trim()}\n`
      })
      if (!notices.length) return
      this.emitFile({
        type: 'asset',
        fileName: NAME,
        source: notices.sort().join(`\n${'-'.repeat(80)}\n\n`),
      })
    },
  }
}
