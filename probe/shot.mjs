// 截图：node probe/shot.mjs out.png [x y w h]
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

const out = process.argv[2] || 'shot.png'
const rect = process.argv.slice(3).map(Number)
const params = { format: 'png' }
if (rect.length === 4) params.clip = { x: rect[0], y: rect[1], width: rect[2], height: rect[3], scale: 2 }
const r = await send('Page.captureScreenshot', params)
if (r.result?.data) { fs.writeFileSync(out, Buffer.from(r.result.data, 'base64')); console.log('saved', out) } else console.log('fail', JSON.stringify(r).slice(0, 500))
ws.close()
