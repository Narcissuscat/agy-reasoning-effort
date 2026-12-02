// Minimal CDP evaluator for the running Antigravity window.
// usage: node cdp.mjs <file-with-js>   |   node cdp.mjs -e "<js>"
import fs from 'node:fs'

const portFile = 'C:/Users/Administrator/AppData/Roaming/Antigravity/DevToolsActivePort'
const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim()

const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
if (!page) { console.error('no page target'); process.exit(1) }

let expr
const arg = process.argv[2]
if (arg === '-e') expr = process.argv[3]
else expr = fs.readFileSync(arg, 'utf8')

const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })

await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true })
if (r.result?.exceptionDetails) console.log('EXCEPTION', JSON.stringify(r.result.exceptionDetails).slice(0, 2000))
console.log(JSON.stringify(r.result?.result?.value, null, 2))
ws.close()
