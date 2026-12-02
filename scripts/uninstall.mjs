#!/usr/bin/env node
/**
 * agy-reasoning-effort · 一键卸载
 *   node scripts/uninstall.mjs            移除插件（保留 preload 补丁，如有）
 *   node scripts/uninstall.mjs --full     连 preload 补丁一起卸
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const full = process.argv.includes('--full')
const log = (s = '') => console.log(s)

const pluginDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-reasoning-effort')
const dataDir = path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', 'agy-reasoning-effort')

let n = 0
for (const dir of [pluginDir, dataDir]) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true })
    log('已删除 ' + dir)
    n++
  }
}
if (!n) log('没有找到已安装的插件目录（可能本来就没装）')

if (full) {
  try {
    execFileSync(process.execPath, [path.join(root, 'src', 'install.mjs'), 'uninstall'], { stdio: 'inherit' })
  } catch {}
  log('已同时清理 preload 补丁（如有）')
}

log('')
log('卸载完成。重启 Antigravity 后模型菜单即恢复原生样式。')
log('（如果之前为调试端口改过快捷方式，可以自己把 --remote-debugging-port=0 去掉。）')
