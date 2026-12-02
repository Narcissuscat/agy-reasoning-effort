#!/usr/bin/env node
/**
 * agy-reasoning-effort · 一键安装（Windows 优先，也可在 macOS/Linux 跑）
 *
 *   node scripts/install.mjs          安装 / 更新
 *   node scripts/install.mjs --check  只检查环境，不写任何东西
 *
 * 做四件事：
 *   1. 找 Antigravity 安装位置和桌面快捷方式
 *   2. 确认快捷方式带 --remote-debugging-port=0（没有就补上，这是插件能注入的前提）
 *   3. 确认 dist/effort-block.js 存在（缺了就自动 build）
 *   4. 把插件文件拷进 ~/.gemini/config/plugins/agy-reasoning-effort
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const isWin = process.platform === 'win32'
const checkOnly = process.argv.includes('--check')

const log = (s = '') => console.log(s)
const ok = (s) => console.log('  [OK]   ' + s)
const warn = (s) => console.log('  [WARN] ' + s)
const bad = (s) => console.log('  [FAIL] ' + s)

let problems = 0

// ---------- 1. Node 版本 ----------
log('\n[1/4] Node.js')
const major = Number(process.versions.node.split('.')[0])
if (major >= 22) ok(`Node ${process.version}（全局 WebSocket 可用）`)
else { bad(`Node ${process.version} 太旧，需要 >= 22：https://nodejs.org/`); problems++ }

// ---------- 2. Antigravity 安装 ----------
log('\n[2/4] Antigravity')
const candidates = [
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity'),
  path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'antigravity'),
  '/Applications/Antigravity.app',
]
const agyRoot = candidates.find((p) => p && fs.existsSync(p))
if (agyRoot) ok('安装目录 ' + agyRoot)
else { bad('找不到 Antigravity 安装目录（装好 Antigravity 再来）'); problems++ }

// ---------- 3. 快捷方式调试端口 ----------
log('\n[3/4] 启动参数')
const shortcut = isWin
  ? [
      path.join(os.homedir(), 'Desktop', 'Antigravity.lnk'),
      path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Antigravity.lnk'),
    ].find((p) => fs.existsSync(p))
  : null

if (!isWin) {
  warn('非 Windows：请自行确保启动命令带 --remote-debugging-port=0')
} else if (!shortcut) {
  warn('没找到 Antigravity 快捷方式；请手动给启动命令加 --remote-debugging-port=0')
} else {
  const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${shortcut.replace(/'/g, "''")}');$s.Arguments`
  let args = ''
  try { args = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim() } catch {}
  if (/--remote-debugging-port(=\d+|\s+\d+)?/i.test(args)) {
    ok('快捷方式已带调试端口：' + (args || '(空)'))
  } else if (checkOnly) {
    warn(`快捷方式缺少调试端口（当前参数：${args || '无'}）`)
  } else {
    const fix = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${shortcut.replace(/'/g, "''")}');` +
      `$a=$s.Arguments; if($a -notmatch '--remote-debugging-port'){ $s.Arguments = (($a + ' --remote-debugging-port=0').Trim()) ; $s.Save() }`
    try {
      execFileSync('powershell', ['-NoProfile', '-Command', fix], { encoding: 'utf8' })
      ok('已给快捷方式补上 --remote-debugging-port=0')
    } catch (e) {
      bad('自动修改快捷方式失败，请手动加 --remote-debugging-port=0：' + e.message)
      problems++
    }
  }
}

// ---------- 4. 打包 + 部署 ----------
log('\n[4/4] 打包与部署')
const bundle = path.join(root, 'dist', 'effort-block.js')
if (!fs.existsSync(bundle)) {
  if (checkOnly) { warn('dist/effort-block.js 不存在（安装时会自动 build）') }
  else {
    log('  dist/effort-block.js 不存在，正在打包…')
    try { execFileSync(process.execPath, [path.join(root, 'src', 'build.mjs')], { stdio: 'inherit' }) }
    catch (e) { bad('打包失败：' + e.message); problems++ }
  }
} else {
  ok('dist/effort-block.js 已存在（' + (fs.statSync(bundle).size / 1024).toFixed(0) + 'KB）')
}

const dest = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy-reasoning-effort')
if (checkOnly) {
  log('\n检查完毕' + (problems ? `，有 ${problems} 项需要处理` : '，环境 OK'))
  process.exit(problems ? 1 : 0)
}
if (problems === 0) {
  try {
    execFileSync(process.execPath, [path.join(root, 'src', 'deploy-plugin.mjs')], { stdio: 'inherit' })
    ok('插件已部署到 ' + dest)
  } catch (e) {
    bad('部署失败：' + e.message)
    problems++
  }
}

log('\n' + '='.repeat(56))
if (problems === 0) {
  log('安装完成。接下来：')
  log('  1) 关掉 Antigravity，用桌面快捷方式重新打开（要带调试端口）')
  log('  2) 点输入框下方的模型名 → 悬停某个模型分组 → 看到滑轨即成功')
  log('  3) 出问题看日志：')
  log('     ' + path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data',
    'agy-reasoning-effort', 'reasoning-effort', 'logs', 'sidecar.log'))
} else {
  log(`安装未完成，有 ${problems} 项失败，按上面的提示处理后重跑本安装器。`)
}
log('='.repeat(56) + '\n')
process.exit(problems ? 1 : 0)
