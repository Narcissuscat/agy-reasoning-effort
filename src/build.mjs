// 把 src/hud.js + assets/*.png 打包成一个可整体注入的 IIFE 文件。
// 用法：node src/build.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const assetsDir = path.join(root, 'assets')
const outDir = path.join(root, 'dist')

const families = ['gemini', 'claude', 'openai', 'deepseek']
const sprites = {}
for (const fam of families) {
  const file = path.join(assetsDir, fam + '.png')
  const b = fs.readFileSync(file)
  sprites[fam] = 'data:image/png;base64,' + b.toString('base64')
}

const hud = fs.readFileSync(path.join(here, 'hud.js'), 'utf8')
const out = `/* agy-reasoning-effort · built ${new Date().toISOString()} */\n` +
  `window.__AGY_SPRITES__ = ${JSON.stringify(sprites)};\n` +
  hud

fs.mkdirSync(outDir, { recursive: true })
const outFile = path.join(outDir, 'effort-block.js')
fs.writeFileSync(outFile, out)
console.log('wrote', outFile, (out.length / 1024).toFixed(0) + 'KB')
