// 真实鼠标事件：node probe/mouse.mjs click|move|drag x y [x2 y2]
import fs from 'node:fs'
const portFile = 'C:/Users/Administrator/AppData/Roaming/Antigravity/DevToolsActivePort'
const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const [mode, xs, ys, xe, ye] = process.argv.slice(2)
const x = Number(xs), y = Number(ys)
const mouse = (type, cx, cy, extra = {}) => send('Input.dispatchMouseEvent', { type, x: cx, y: cy, button: 'left', clickCount: 1, buttons: 1, ...extra })

if (mode === 'click') {
  await mouse('mouseMoved', x, y, { buttons: 0, button: 'none' })
  await sleep(80)
  await mouse('mousePressed', x, y)
  await sleep(60)
  await mouse('mouseReleased', x, y)
} else if (mode === 'move') {
  await mouse('mouseMoved', x, y, { buttons: 0, button: 'none' })
} else if (mode === 'drag') {
  const steps = 12
  await mouse('mouseMoved', x, y, { buttons: 0, button: 'none' })
  await mouse('mousePressed', x, y)
  for (let i = 1; i <= steps; i++) {
    await mouse('mouseMoved', x + ((Number(xe) - x) * i) / steps, y + ((Number(ye) - y) * i) / steps)
    await sleep(16)
  }
  await sleep(120)
  await mouse('mouseReleased', Number(xe), Number(ye))
}
console.log('ok', mode, x, y)
ws.close()
