// 打 GitHub Release 用的 zip：只带用户需要的文件，不带 src/probe/docs
// 用法：node src/pack-release.mjs
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const name = `agy-reasoning-effort-v${pkg.version}`
const outDir = path.join(root, 'release')
const stage = path.join(outDir, name)

const files = [
  'plugin.json',
  'package.json',
  'README.md',
  'LICENSE',
  'install.bat',
  'uninstall.bat',
  'assets/logo.svg',
  'dist/effort-block.js',
  'scripts/install.mjs',
  'scripts/uninstall.mjs',
  'src/build.mjs',
  'src/deploy-plugin.mjs',
  'src/install.mjs',
  'src/hud.js',
  'sidecars/reasoning-effort/sidecar.json',
  'sidecars/reasoning-effort/main.mjs',
]

fs.rmSync(stage, { recursive: true, force: true })
for (const rel of files) {
  const from = path.join(root, rel)
  if (!fs.existsSync(from)) { console.log('skip (missing):', rel); continue }
  const to = path.join(stage, rel)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.copyFileSync(from, to)
}
fs.mkdirSync(path.join(stage, 'assets'), { recursive: true })

const zip = path.join(outDir, `${name}.zip`)
fs.rmSync(zip, { force: true })
if (process.platform === 'win32') {
  execFileSync('powershell', ['-NoProfile', '-Command',
    `Compress-Archive -Path '${stage}\\*' -DestinationPath '${zip}' -Force`], { stdio: 'inherit' })
} else {
  execFileSync('zip', ['-r', zip, name], { cwd: outDir, stdio: 'inherit' })
}
const size = (fs.statSync(zip).size / 1024 / 1024).toFixed(1)
console.log(`\n${zip}  (${size}MB)`)
console.log('提示：GitHub Release 里一并附上 sha256，方便用户校验：')
console.log(`  certutil -hashfile ${name}.zip SHA256`)
