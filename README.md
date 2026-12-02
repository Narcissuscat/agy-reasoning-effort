# agy-reasoning-effort

**在 Antigravity 的模型菜单里，用一条滑轨调节模型的思考强度。** 拖动时 Q 版角色会沿着轨道奔跑，拖得越快她跑得越急；松手吸附到最近的档位，并立刻生效。

<p align="center">
  <img src="docs/preview-gemini.gif" width="420" alt="Gemini 分组的滑轨">
  <img src="docs/preview-claude.gif" width="420" alt="Claude 分组的滑轨">
</p>

左边是悬停 **Gemini** 分组（Gemini 娘 + 蓝色轨道），右边是悬停 **Claude** 分组（Claude 娘 + 橙色轨道）。

## 功能

- **原位替换**：点开模型菜单、把鼠标移到任意模型分组，右侧弹出的「低 / 中 / 高 / Extra High」会变成一条可拖动的滑轨
- **跟随模型换角色**：悬停 Gemini 是 Gemini 娘，悬停 Claude 就换成 Claude 娘，轨道配色也跟着换
- **真正的切换**：松手后吸附到最近档位，走的是 Antigravity 原本的选中逻辑，模型数据和用量都照常
- **不影响升级**：以插件形式运行，不修改 Antigravity 的安装目录，App 更新后不用重装
- **无 Token 消耗**：纯界面层，不向模型发送任何内容

## 安装

**Windows**

1. 到 [Releases](../../releases) 下载最新的 `agy-reasoning-effort-vX.zip`，解压到任意目录
2. **双击 `install.bat`**（需要 Node.js 22 或更高版本）
3. 关掉 Antigravity，重新打开

安装器会自动检查环境、补上必需的启动参数、并把插件放进正确位置。只想知道环境行不行、不想装：

```powershell
node scripts/install.mjs --check
```

**macOS / Linux**

```bash
node src/build.mjs
node src/deploy-plugin.mjs
```

然后确保 Antigravity 启动时带 `--remote-debugging-port=0`（例如 `open -a Antigravity --args --remote-debugging-port=0`），再重启。

## 使用

1. 点输入框下方的**模型名**（比如 `Gemini 4 Neon 高`）
2. 把鼠标移到想调的模型分组上
3. 在右侧滑轨上按住左键拖动，松手即生效

## 卸载

- Windows：双击 `uninstall.bat`
- 手动：删掉 `~/.gemini/config/plugins/agy-reasoning-effort` 目录，重启 Antigravity

## 常见问题

**看不到滑轨？**
多半是 Antigravity 没有带调试参数启动。重新跑一次安装器（它会自动补上），或者手动处理：右键桌面上的 Antigravity 快捷方式 → 属性 → 在「目标」末尾空一格加上 `--remote-debugging-port=0`。改完必须重启 Antigravity。

**拖完松手，菜单就关了？**
正常。切换档位走的是 Antigravity 原本的菜单项点击，它本来就选完即关。

**Orchestrator 为什么没有滑轨？**
Orchestrator 那一栏是「用哪个模型来规划」，不是思考档位，子菜单里是模型列表；它的档位在更里面一层（悬停具体某个 planner 模型才出现）。而这一栏的形态 Antigravity 官方还在变（有时直接拆成几个平铺选项），所以暂时没有接管。

**Antigravity 升级后失效了？**
一般不会，插件不依赖安装目录。如果 UI 大改导致选择器失效，更新插件即可。

**会影响用量或计费吗？**
不会。它只是帮你点了一下原本就要点的那个档位。

## 出处

跑步角色的精灵图来自 [dsh-reasoning-effort](https://github.com/HanaAyane/dsh-reasoning-effort)（MIT），原样引用、未作修改。

## 许可

[MIT](LICENSE)
