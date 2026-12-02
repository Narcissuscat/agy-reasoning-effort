# agy-reasoning-effort

把 **dsh-reasoning-effort**（DeepSeek Harness 里那个"拖动调推理强度、角色沿滑轨跑"的控件）搬到 **Antigravity** 上。

- 原生位置：Antigravity 的 **模型菜单 → Thinking effort 子面板**（低 / 中 / 高 / Extra High）
- 原生交互：那个子面板本来是一列单选项，现在换成一条**可拖动的滑轨**，角色站在滑块上随拖动加速奔跑
- 拖动 → 松手吸附到最近档位 → 走 Antigravity 原本的"选中该项"动作（等价于你手点那一档）

<p align="center">
  <img src="docs/preview-gemini.gif" width="360" alt="悬停 Gemini 分组时的滑轨">
  <img src="docs/preview-claude.gif" width="360" alt="悬停 Claude 分组时的滑轨">
</p>

左边是悬停 **Gemini** 分组（Gemini 娘 + 蓝色轨道），右边是悬停 **Claude** 分组（Claude 娘 + 橙色轨道）——角色和配色都跟着你正悬停的那个模型走。

## 出处与致谢

**控件逻辑与全部跑步精灵图来自 [dsh-reasoning-effort](https://github.com/HanaAyane/dsh-reasoning-effort)（作者 HanaAyane，MIT License）。**

- 原仓库：<https://github.com/HanaAyane/dsh-reasoning-effort>
- 美术资源：本仓库 `assets/{gemini,claude,openai,deepseek}.png` 即原仓库 `assets/runners/` 下的同名文件，**原样复制、未做任何修改**（每张 1280×110，横排 16 帧、单帧 80×110 的 Q 版跑步精灵图）。原仓库还有 grok / kimi / glm / qwen / minimax 等其它家族的图，本项目暂未用到。
- 两者的差别：原版跑在 **DeepSeek Harness 的 Web GUI** 里，通过 DSH 的 `sessions.models` API 读写档位；本项目跑在 **Antigravity** 里，改的是它模型菜单里的 `Thinking effort` 子面板，换档靠点击原生 `menuitemradio`，不碰任何私有协议。
- Antigravity 的插件 + CDP 注入做法参考了 [agy-wallpaper-prism](https://github.com/azwosile/agy-wallpaper-prism)（MIT）的 sidecar 结构。

## 现在是什么形态（v0.2）

**Antigravity 插件 + sidecar 走 CDP 注入，不修改 `resources/app`。**

| | v0.1（旧） | v0.2（现在） |
|---|---|---|
| 投递方式 | 往 `resources/app/dist/preload.js` 追加分隔块 | 插件 sidecar 连宿主 CDP，往页面 `Runtime.evaluate` 注入 |
| 装在哪 | Antigravity 安装目录 | `~/.gemini/config/plugins/agy-reasoning-effort/` |
| Antigravity 更新后 | 被覆盖，要重装 | 不受影响 |
| 需要什么 | 无 | 用带 `--remote-debugging-port=0` 的快捷方式启动（Electron 会把随机端口写进 `%APPDATA%\Antigravity\DevToolsActivePort`） |

Antigravity 会**自动发现** `~/.gemini/config/plugins/<name>/sidecars/<name>/sidecar.json` 并拉起 sidecar，**不需要**手动往 `config.json` 里注册。

## 它怎么工作

Antigravity 的推理强度不是"同一模型的一个参数"，而是**同一模型的一组模型选项**：

```
Gemini 4 Hydrogen (low) / (medium) / (high) / (xhigh)   ← 后端返回的模型列表
     ↓ Hub（127.0.0.1:<随机端口> 的 React 页面）按 base 名分组
模型菜单 → 悬停 "Gemini 4 Hydrogen" → 右侧 "Thinking effort" 子菜单
     ↓ DOM
[role="menu"] > [data-testid="model-selector-effort-header"]
              > [role="group"] > div[role="menuitemradio"][aria-checked]
```

sidecar 每 2.5s 检查页面心跳，发现页面刷新/导航就重新注入；注入的面板是
`position: fixed` 挂在 `document.body` 上的**浮层**（覆盖原生档位区），松手时 `click()`
对应的 `menuitemradio`，持久化/切模型/计费全走官方逻辑。

- 角色按**悬停的那个模型组**选精灵图（gemini / claude / openai / deepseek），16 帧 PNG
- 轨道配色跟随角色；档位名为固定宽度，换档时菜单不会被撑宽（不抽搐）
- 只改 DOM 外观，不伪造请求、不改 language_server

## 安装（Windows：双击 install.bat）

1. 去 [Releases](../../releases) 下载 `agy-reasoning-effort-vX.zip`，解压到任意目录（路径别带空格也行，脚本用 `%~dp0`）
2. **双击 `install.bat`**
3. 关掉 Antigravity，用桌面快捷方式重新打开

`install.bat` 会做四件事：检查 Node ≥ 22 → 找 Antigravity 安装位置 → **自动给桌面快捷方式补上 `--remote-debugging-port=0`**（没有才补，有就跳过）→ 打包并部署插件。

只想先看环境行不行（不写任何文件）：

```powershell
node scripts/install.mjs --check
```

卸载：双击 `uninstall.bat`（`uninstall.bat --full` 连 preload 补丁一起清）。

> 为什么必须带调试端口：Antigravity 的插件机制只能提供 sidecar 进程和侧栏 UI，**不能直接往主界面塞 DOM**。滑轨是靠 sidecar 连宿主 CDP 注入的，没有调试端口就没有 CDP。这一步安装器会自动处理。

验证：

```powershell
Get-Content "$env:USERPROFILE\.gemini\antigravity\sidecar_data\agy-reasoning-effort\reasoning-effort\logs\sidecar.log" -Tail 5
```

正常会看到 `[agy-effort] 已注入页面 <targetId>`。

## 安装（手动 / macOS·Linux）

```bash
node src/build.mjs          # assets/*.png + src/hud.js → dist/effort-block.js
node src/deploy-plugin.mjs  # 拷插件文件到 ~/.gemini/config/plugins/agy-reasoning-effort
```

然后确保 Antigravity 启动命令带 `--remote-debugging-port=0`（macOS 用 `open -a Antigravity --args --remote-debugging-port=0`），再重启。

## 备选：preload 补丁（不需要调试端口）

如果没有调试端口、又不想改快捷方式，可以退回 v0.1 的方式：

```bash
node src/install.mjs install     # 往 preload.js 追加 AGY_EFFORT_SLIDER_BEGIN/END（自动备份，可 uninstall）
```

**两种方式千万别同开**，会出现两个注入实例互相踢。切换前先卸掉另一条：

```bash
node src/install.mjs uninstall
```

## 已知限制

1. **拖完松手菜单会关**——切换走的是原生菜单项点击，Antigravity 本来选完就关。
2. Orchestrator 的第三层（planner 档位）还没接：`src/hud.js` 里 `ORCH_ENABLED=false`。等后端把 Orchestrator 稳定回"带 planner 子菜单"的形态再开（后端会在三层 / 三个平铺变体之间来回切）。
3. 依赖 `data-testid="model-selector-effort-*"` 这些 DOM 标记，官方大改 UI 时要跟着改选择器。
4. 必须用带调试端口的快捷方式启动；直接双击 exe 或开始菜单那个没参数的快捷方式不会有滑块。

## 开发

```
src/hud.js                     控件本体（DOM 注入 + 手势 + 精灵图）
src/build.mjs                  内联精灵图 → dist/effort-block.js
src/deploy-plugin.mjs          部署到 ~/.gemini/config/plugins
src/install.mjs                preload 补丁安装/卸载（备选路径）
sidecars/reasoning-effort/     插件 sidecar：main.mjs 连 CDP 注入、sidecar.json 清单
plugin.json / package.json     插件与包元信息
assets/*.png                   16 帧跑步精灵图（来自 dsh-reasoning-effort，MIT）
probe/                         CDP 调试脚本（打开菜单 / 拖动 / 截图 / 验收）
```

## 许可

本项目代码为 MIT，见 [LICENSE](LICENSE)。

控件逻辑与精灵图沿用 [dsh-reasoning-effort](https://github.com/HanaAyane/dsh-reasoning-effort)（MIT）；`assets/runners/*.png` 版权归原作者，本仓库仅作原样引用。
