// 更新已发布 Release 里的 zip（先用 src/pack-release.mjs 重新打包）
// 用法：node scripts/update-asset.mjs [tag]
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const REPO = 'Narcissuscat/agy-reasoning-effort'
const tag = process.argv[2] || 'v0.2.0'
const zipName = `agy-reasoning-effort-${tag}.zip`
const zipPath = path.join(root, 'release', zipName)
if (!fs.existsSync(zipPath)) { console.error('缺少', zipPath, '——先跑 node src/pack-release.mjs'); process.exit(1) }

const cred = execFileSync('git', ['credential-wincred', 'get'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8' })
const token = cred.split('\n').find((l) => l.startsWith('password=')).slice('password='.length)
const auth = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }

const rel = await (await fetch(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`, { headers: auth })).json()
if (!rel.id) { console.error('找不到 release', tag, JSON.stringify(rel).slice(0, 200)); process.exit(1) }

for (const a of rel.assets || []) {
  if (a.name === zipName) {
    const d = await fetch(`https://api.github.com/repos/${REPO}/releases/assets/${a.id}`, { method: 'DELETE', headers: auth })
    console.log('删除旧 asset', a.name, d.status)
  }
}

const buf = fs.readFileSync(zipPath)
const up = await (await fetch(`https://uploads.github.com/repos/${REPO}/releases/${rel.id}/assets?name=${encodeURIComponent(zipName)}`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/zip', 'Content-Length': String(buf.length) },
  body: buf,
})).json()
if (!up.browser_download_url) { console.error('上传失败', JSON.stringify(up).slice(0, 300)); process.exit(1) }
console.log('新 asset:', up.browser_download_url)
console.log('sha256:', crypto.createHash('sha256').update(buf).digest('hex'))
