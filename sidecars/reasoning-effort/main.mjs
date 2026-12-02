/**
 * agy-reasoning-effort · sidecar
 *
 * 作用：连上 Antigravity 宿主窗口的 CDP，把 dist/effort-block.js 注入 Hub 页面，
 *       并在页面刷新/导航后自动重注入。不修改 resources/app 下任何文件。
 *
 * 端口发现顺序：
 *   1) 环境变量 AGY_EFFORT_CDP_PORT
 *   2) %APPDATA%\Antigravity\DevToolsActivePort（快捷方式带 --remote-debugging-port=0 时由 Electron 写入）
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const BUNDLE_PATH = path.join(here, '..', '..', 'dist', 'effort-block.js')
const HEARTBEAT_GAP_MS = 9000
const TICK_MS = 2500

const log = (...a) => console.log('[agy-effort]', ...a)

let bundle = ''
const loadBundle = () => {
  try {
    bundle = fs.readFileSync(BUNDLE_PATH, 'utf8')
    return true
  } catch (e) {
    log('bundle 读取失败:', e.message, BUNDLE_PATH)
    return false
  }
}

const devtoolsPortFile = () => path.join(process.env.APPDATA || os.homedir(), 'Antigravity', 'DevToolsActivePort')

const readPort = () => {
  if (process.env.AGY_EFFORT_CDP_PORT) return Number(process.env.AGY_EFFORT_CDP_PORT) || 0
  try {
    const txt = fs.readFileSync(devtoolsPortFile(), 'utf8').split('\n')[0].trim()
    return Number(txt) || 0
  } catch {
    return 0
  }
}

/** 当前连接 */
let sock = null
let send = null
let currentTargetId = null

const dropConn = () => {
  try { sock?.close() } catch {}
  sock = null
  send = null
  currentTargetId = null
}

const pickTarget = async (port) => {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2500) })
  const list = await res.json()
  return list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1:/.test(t.url || '')) || null
}

const connect = (target) => new Promise((resolve, reject) => {
  const s = new WebSocket(target.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  const timer = setTimeout(() => { try { s.close() } catch {} ; reject(new Error('connect timeout')) }, 5000)
  const sendFn = (method, params = {}) => new Promise((res, rej) => {
    if (!s || s.readyState !== 1) return rej(new Error('socket not open'))
    const i = ++id
    pending.set(i, { res, rej })
    try { s.send(JSON.stringify({ id: i, method, params })) } catch (e) { pending.delete(i); rej(e) }
  })
  s.onmessage = (ev) => {
    let m
    try { m = JSON.parse(ev.data) } catch { return }
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m); pending.delete(m.id) }
  }
  s.onclose = () => {
    for (const { rej } of pending.values()) rej(new Error('socket closed'))
    pending.clear()
    if (sock === s) dropConn()
  }
  s.onerror = () => {}
  s.onopen = () => {
    clearTimeout(timer)
    sock = s
    send = sendFn
    currentTargetId = target.id
    resolve()
  }
})

const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true })
  if (r?.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 160))
  return r?.result?.result?.value
}

const inject = async () => {
  const hb = ';try{clearInterval(window.__AGY_EFFORT_HB__)}catch{};setInterval(function(){window.__AGY_EFFORT_ALIVE__=Date.now()},3000);window.__AGY_EFFORT_ALIVE__=Date.now();\n'
  await evalJs(hb + bundle)
  log('已注入页面', currentTargetId)
}

let busy = false
const tick = async () => {
  if (busy) return
  busy = true
  try {
    if (!bundle && !loadBundle()) return
    const port = readPort()
    if (!port) return
    if (!sock) {
      let target
      try { target = await pickTarget(port) } catch { return }
      if (!target) return
      try {
        await connect(target)
        await inject()
      } catch (e) {
        log('连接/注入失败:', e.message)
        dropConn()
      }
      return
    }
    try {
      const alive = await evalJs('window.__AGY_EFFORT_ALIVE__ || 0')
      if (Date.now() - Number(alive) > HEARTBEAT_GAP_MS) {
        log('页面心跳丢失（多半是刷新/导航），重注入')
        await inject()
      }
    } catch (e) {
      log('连接失效:', e.message)
      dropConn()
    }
  } finally {
    busy = false
  }
}

log('sidecar 启动，bundle =', BUNDLE_PATH)
loadBundle()
setInterval(() => { tick().catch((e) => log('tick 异常:', e.message)) }, TICK_MS)
tick().catch((e) => log('首次 tick 异常:', e.message))

process.on('SIGTERM', () => { dropConn(); process.exit(0) })
process.on('SIGINT', () => { dropConn(); process.exit(0) })
