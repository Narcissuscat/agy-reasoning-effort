// 发布 GitHub Release 并上传 zip（用本机 git 凭据里的 token）
// 用法：node scripts/publish-release.mjs [tag]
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

if (!fs.existsSync(zipPath)) {
  console.error('找不到安装包：', zipPath, '\n先跑 node src/pack-release.mjs')
  process.exit(1)
}

// ---------- token（从系统凭据管理器取，不落盘不打印） ----------
const cred = execFileSync('git', ['credential-wincred', 'get'], {
  input: 'protocol=https\nhost=github.com\n\n',
  encoding: 'utf8',
})
const token = cred.split('\n').find((l) => l.startsWith('password=')).slice('password='.length)
if (!token) { console.error('拿不到 GitHub 凭据'); process.exit(1) }
const auth = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }

const buf = fs.readFileSync(zipPath)
const sha = crypto.createHash('sha256').update(buf).digest('hex')
const sizeMB = (buf.length / 1024 / 1024).toFixed(2)

const body = `把 DeepSeek Harness 里那个"拖动调推理强度 + 角色奔跑"的滑轨搬进 Antigravity 模型菜单。

打开模型菜单、悬停任意模型分组，原本的「低 / 中 / 高 / Extra High」会变成一条可拖动的滑轨，Q 版角色站在滑块上跟着跑，松手吸附到最近档位并真正切换。角色跟着**你正悬停的那个模型组**变（Gemini 娘 / Claude 娘…），轨道配色也跟着换。

## 安装（Windows）

1. 下载本页的 \`${zipName}\`，解压到任意目录
2. **双击 \`install.bat\`**（需要 Node.js ≥ 22）
3. 关掉 Antigravity，用桌面快捷方式重新打开

安装器会检查环境、**自动给桌面快捷方式补上 \`--remote-debugging-port=0\`**、然后部署插件。只想体检不装：\`node scripts/install.mjs --check\`。卸载：双击 \`uninstall.bat\`。

## 这个版本

- 形态从"改 \`resources/app/dist/preload.js\`"改成 **Antigravity 插件 + sidecar 走 CDP 注入**，不再修改安装目录，Antigravity 自动更新后无需重装
- 角色跟随**悬停的模型组**（此前取的是已选中模型，会串味）
- 换档时菜单不再抽搐（档位名定宽 + 浮层尺寸锁定）
- 修掉一次把宿主渲染进程顶到 4.7GB 的重建风暴（改用 fixed 浮层）

## 已知限制

- 拖完松手菜单会关（切换走原生菜单项点击，Antigravity 本来如此）
- Orchestrator 的第三层（planner 档位）暂未接管，等官方稳定回三层形态
- 必须用带调试端口的快捷方式启动；安装器会帮你加

## 校验

\`\`\`
${zipName}
大小 ${sizeMB} MB
SHA256 ${sha}
\`\`\`

## 出处

控件逻辑与全部跑步精灵图来自 [dsh-reasoning-effort](https://github.com/HanaAyane/dsh-reasoning-effort)（作者 HanaAyane，MIT），精灵图原样引用未修改。插件 + CDP 注入结构参考 [agy-wallpaper-prism](https://github.com/azwosile/agy-wallpaper-prism)（MIT）。
`

// ---------- 1. 创建 release ----------
console.log('创建 release', tag, '…')
const relRes = await fetch(`https://api.github.com/repos/${REPO}/releases`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({ tag_name: tag, name: `${tag} · Antigravity 推理强度滑轨`, body, draft: false, prerelease: false }),
})
const rel = await relRes.json()
if (!relRes.ok) { console.error('创建失败', relRes.status, JSON.stringify(rel).slice(0, 400)); process.exit(1) }
console.log('release id =', rel.id, 'url =', rel.html_url)

// ---------- 2. 上传 asset ----------
console.log('上传', zipName, `(${sizeMB} MB)…`)
const upRes = await fetch(`https://uploads.github.com/repos/${REPO}/releases/${rel.id}/assets?name=${encodeURIComponent(zipName)}`, {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/zip', 'Content-Length': String(buf.length) },
  body: buf,
})
const up = await upRes.json()
if (!upRes.ok) { console.error('上传失败', upRes.status, JSON.stringify(up).slice(0, 400)); process.exit(1) }
console.log('完成：', up.browser_download_url)
console.log('SHA256', sha)
