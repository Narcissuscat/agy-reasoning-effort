// 测试：Page.startScreencast 能否持续录制而不关 popover
import fs from 'node:fs'
const port = fs.readFileSync(`${process.env.APPDATA}/Antigravity/DevToolsActivePort`, 'utf8').split('\n')[0].trim()
const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const page = list.find((t) => t.type === 'page' && /^https?:\/\/127\.0\.0\.1/.test(t.url))
const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
const frames = []
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return }
  if (m.method === 'Page.screencastFrame') {
    frames.push(m.params.data)
    ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } }))
  }
}
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
await new Promise((res, rej) => { if (ws.readyState === 1) return res(); ws.onopen = res; ws.onerror = rej })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const evalJs = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true })).result?.result?.value
const mouse = (t, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type: t, x, y, button: 'left', clickCount: 1, buttons: 1, ...extra })

await mouse('mouseMoved', 300, 200, { buttons: 0, button: 'none' })
await evalJs(`(()=>{document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:300,clientY:200}));document.body.click();return 1})()`)
await sleep(400)
await evalJs(`(async()=>{const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const t=document.querySelector('[data-testid="model-selector-trigger"]');if(document.querySelector('[data-testid="model-selector-panel"]'))return 1;const r=t.getBoundingClientRect();const o={bubbles:true,cancelable:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,button:0,buttons:1,pointerType:'mouse',isPrimary:true};t.dispatchEvent(new PointerEvent('pointerdown',o));t.dispatchEvent(new MouseEvent('mousedown',o));t.dispatchEvent(new PointerEvent('pointerup',o));t.dispatchEvent(new MouseEvent('mouseup',o));await sleep(700);return 1})()`)
const g = await evalJs(`(()=>{const g=document.querySelector('[data-testid="model-selector-effort-group"]');const r=g.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
await mouse('mouseMoved', g.x, g.y, { buttons: 0, button: 'none' })
await sleep(900)
console.log('hover 后 panel:', await evalJs(`!!document.querySelector('#agy-effort-panel')`))

await send('Page.enable')
await send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 700, maxHeight: 700, everyNthFrame: 1 })
await sleep(600)
const st1 = await evalJs(`!!document.querySelector('#agy-effort-panel')`)
await sleep(600)
const st2 = await evalJs(`!!document.querySelector('#agy-effort-panel')`)
await send('Page.stopScreencast')
console.log('screencast 期间 panel:', st1, st2, '帧数:', frames.length)
if (frames.length) {
  fs.writeFileSync('docs/_sc-test.jpg', Buffer.from(frames[Math.floor(frames.length / 2)], 'base64'))
  console.log('样本帧已存 docs/_sc-test.jpg')
}
ws.close()
