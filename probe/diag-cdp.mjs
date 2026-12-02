// 诊断：CDP 连接稳不稳（不注入大脚本，只做小 evaluate）
import fs from 'node:fs'
const portFile = `${process.env.APPDATA}/Antigravity/DevToolsActivePort`
const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
console.log('target', page.id, page.url.slice(0, 60))

const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
}
ws.onopen = () => console.log('OPEN')
ws.onclose = (e) => console.log('CLOSE', e.code, e.reason)
ws.onerror = (e) => console.log('ERROR', e.message || e)
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })

await new Promise((r) => setTimeout(r, 800))
for (let i = 0; i < 6; i++) {
  const r = await send('Runtime.evaluate', { expression: 'Date.now()', returnByValue: true })
  console.log('ping', i, JSON.stringify(r.result?.result?.value ?? r).slice(0, 80))
  await new Promise((x) => setTimeout(x, 1500))
}
// 再试一次大 payload（模拟 bundle）
const big = 'var __x=' + JSON.stringify('a'.repeat(200000)) + ';' + '1'
const rb = await send('Runtime.evaluate', { expression: big, returnByValue: true })
console.log('big payload:', JSON.stringify(rb.result?.result?.value ?? rb).slice(0, 80))
await new Promise((x) => setTimeout(x, 1200))
const r2 = await send('Runtime.evaluate', { expression: 'Date.now()', returnByValue: true })
console.log('ping after big', JSON.stringify(r2.result?.result?.value ?? r2).slice(0, 80))
ws.close()
