import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Names the built pages after their content, so the same pages have the same name in the app and on the website.
 * `pack.ts [folder for the website] [folder with the pages]`. With the first it also lays them out for the website: every file under its checksum, because GitHub's cache may still
 * hold an older file under an old name, and `latest.json`, which names the newest version.
 */
const SHELL_NEEDED = 1
const [, , out, www = join(import.meta.dirname, 'www')] = process.argv

const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
const files = readdirSync(www, { recursive: true, encoding: 'utf8' })
  .filter((path) => path !== 'version.json' && statSync(join(www, path)).isFile()).sort()
  .map((path) => ({ path, sha256: hash(readFileSync(join(www, path))) }))
const version = hash(files.map(({ path, sha256 }) => `${path} ${sha256}`).join('\n')).slice(0, 12)

writeFileSync(join(www, 'version.json'), JSON.stringify({ version }))
if (out) {
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const { path, sha256 } of files) copyFileSync(join(www, path), join(out, sha256))
  writeFileSync(join(out, 'latest.json'), JSON.stringify({ version, shell: SHELL_NEEDED, files }))
}
console.log(`${version}: ${files.length} files, ${(files.reduce((sum, { path }) => sum + statSync(join(www, path)).size, 0) / 1e6).toFixed(1)} MB${out ? ` in ${out}` : ''}`)
