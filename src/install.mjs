#!/usr/bin/env node
/**
 * agy-reasoning-effort 安装器（Antigravity preload 补丁）
 *
 *   node install.mjs            # 安装 / 更新（幂等）
 *   node install.mjs status     # 查看是否已安装
 *   node install.mjs uninstall  # 卸载（移除注入块）
 *
 * 原理：把 dist/effort-block.js 包进一段带分隔标记的补丁，追加到
 *   <Antigravity>/resources/app/dist/preload.js
 * 与 gemini-neko-cockpit / 汉化补丁共存（各自独立分隔块）。
 * Antigravity 自动更新会覆盖 resources/app，更新后需要重跑一次安装。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const TARGET = process.env.AGY_PRELOAD
  || 'C:/Users/Administrator/AppData/Local/Programs/antigravity/resources/app/dist/preload.js'
const BEGIN = '// ===== AGY_EFFORT_SLIDER_BEGIN'
const END = '// ===== AGY_EFFORT_SLIDER_END ====='
const VERSION = '0.1.0'

const action = process.argv[2] || 'install'

const hasBlock = (src) => src.includes(BEGIN) && src.includes(END)
const stripBlock = (src) => {
  const b = src.indexOf(BEGIN)
  const e = src.indexOf(END)
  if (b < 0 || e < 0 || e < b) return src
  return (src.slice(0, b) + src.slice(e + END.length)).replace(/\n{3,}/g, '\n\n')
}

if (!fs.existsSync(TARGET)) {
  console.error('找不到 preload.js：', TARGET)
  console.error('（Antigravity 若已更新或换盘，用环境变量 AGY_PRELOAD 指定）')
  process.exit(1)
}
const src = fs.readFileSync(TARGET, 'utf8')

if (action === 'status') {
  const b = src.indexOf(BEGIN)
  console.log(hasBlock(src) ? '已安装：' + src.slice(b, src.indexOf('\n', b)) : '未安装')
  console.log('target:', TARGET, `(${(src.length / 1024).toFixed(0)}KB)`)
  process.exit(0)
}

if (action === 'uninstall') {
  if (!hasBlock(src)) { console.log('未安装，无需卸载'); process.exit(0) }
  const bak = TARGET + '.bak-before-uninstall-' + Date.now()
  fs.copyFileSync(TARGET, bak)
  fs.writeFileSync(TARGET, stripBlock(src))
  console.log('已卸载。备份：', bak)
  process.exit(0)
}

if (action !== 'install') { console.error('未知动作：', action); process.exit(1) }

const block = fs.readFileSync(path.join(root, 'dist', 'effort-block.js'), 'utf8')
const payload =
  `\n${BEGIN} (agy-reasoning-effort v${VERSION} · built ${new Date().toISOString()}) =====\n` +
  `;(function () {\n  try {\n${block}\n  } catch (err) {\n    try { console.error('[agy-effort] init failed', err) } catch {}\n  }\n})();\n` +
  `${END}\n`

const next = hasBlock(src) ? stripBlock(src) + payload : src + payload
if (!hasBlock(src)) {
  const bak = TARGET + '.bak-effort-' + Date.now()
  fs.copyFileSync(TARGET, bak)
  console.log('原文件已备份：', bak)
}
fs.writeFileSync(TARGET, next)
console.log(`已安装 v${VERSION} → ${TARGET}`)
console.log(`preload.js ${(src.length / 1024).toFixed(0)}KB → ${(next.length / 1024).toFixed(0)}KB`)
console.log('重启 Antigravity 后生效（或重开模型菜单）。')
