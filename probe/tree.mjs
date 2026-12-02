// 打印目录树（跳过 node_modules/.git）
import fs from 'node:fs'
import path from 'node:path'

const root = process.argv[2] || '.'
const skip = new Set(['node_modules', '.git', 'assets', '__pycache__'])
const showAll = process.argv.includes('--all')

const walk = (dir, prefix = '') => {
  let entries = []
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  entries = entries
    .filter((e) => showAll || !skip.has(e.name))
    .sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1))
  entries.forEach((e, i) => {
    const last = i === entries.length - 1
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      console.log(prefix + (last ? '└── ' : '├── ') + e.name + '/')
      walk(full, prefix + (last ? '    ' : '│   '))
    } else {
      const kb = (fs.statSync(full).size / 1024)
      const size = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : Math.max(1, Math.round(kb)) + 'KB'
      console.log(prefix + (last ? '└── ' : '├── ') + e.name + `  (${size})`)
    }
  })
}

console.log(root)
walk(root)
