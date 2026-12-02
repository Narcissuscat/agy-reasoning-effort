// 更新 Release 说明里的 sha256 / 体积（更新 asset 后跑一次）
import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = 'Narcissuscat/agy-reasoning-effort'
const tag = process.argv[2] || 'v0.2.0'
const zipName = `agy-reasoning-effort-${tag}.zip`
const zipPath = path.join(root, 'release', zipName)
if (!fs.existsSync(zipPath)) { console.error('缺少 zip'); process.exit(1) }

const buf = fs.readFileSync(zipPath)
const sha = crypto.createHash('sha256').update(buf).digest('hex')
const sizeMB = (buf.length / 1024 / 1024).toFixed(2)

const cred = execFileSync('git', ['credential-wincred', 'get'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8' })
const token = cred.split('\n').find((l) => l.startsWith('password=')).slice('password='.length)
const auth = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }

const rel = await (await fetch(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`, { headers: auth })).json()
if (!rel.id) { console.error('找不到 release'); process.exit(1) }

let body = rel.body || ''
body = body.replace(/大小 [\d.]+ MB/, `大小 ${sizeMB} MB`)
body = body.replace(/SHA256 [0-9a-f]{64}/, `SHA256 ${sha}`)
if (!/SHA256 [0-9a-f]{64}/.test(body)) body += `\n\n校验：\n\`\`\`\n${zipName}\n大小 ${sizeMB} MB\nSHA256 ${sha}\n\`\`\`\n`

const res = await fetch(`https://api.github.com/repos/${REPO}/releases/${rel.id}`, {
  method: 'PATCH',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({ body }),
})
const j = await res.json()
console.log(res.ok ? '已更新 release 说明' : '失败 ' + JSON.stringify(j).slice(0, 200))
console.log('sha256:', sha, '大小:', sizeMB + 'MB')
