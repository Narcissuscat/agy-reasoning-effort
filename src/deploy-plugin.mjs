// 把插件文件部署到 Antigravity 的插件目录（不改 resources/app）
// 用法：node src/deploy-plugin.mjs
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dest = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-reasoning-effort')

const files = [
  'plugin.json',
  'package.json',
  'README.md',
  'assets/logo.svg',
  'dist/effort-block.js',
  'sidecars/reasoning-effort/sidecar.json',
  'sidecars/reasoning-effort/main.mjs',
]

let copied = 0
for (const rel of files) {
  const from = path.join(root, rel)
  const to = path.join(dest, rel)
  if (!fs.existsSync(from)) { console.log('skip (missing):', rel); continue }
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.copyFileSync(from, to)
  copied++
  console.log('copied', rel, (fs.statSync(to).size / 1024).toFixed(0) + 'KB')
}
console.log(`\n部署完成：${copied}/${files.length} 个文件 → ${dest}`)
console.log('下一步：重启 Antigravity（从带 --remote-debugging-port 的快捷方式启动）。')
console.log('Antigravity 会自动发现 sidecars/*/sidecar.json 并拉起进程，不需要注册 config.json。')
