# 慧填 hui-tian · 智能填单助手 0.1.5

慧填是面向 Chrome 和 Edge 的智能填单助手。你提供材料，助手在侧栏列出拟填的字段和原值，等你确认后填写并核对结果。

建议使用独立浏览器配置和模拟表单。网页内容、任务材料、附件和工具结果可能发给所选模型，详见 [隐私说明](PRIVACY.md)。

## 安装与试用

1. 从源码安装时，按照下方“本地开发”步骤构建，使用 `dist/` 目录。已有 `hui-tian-0.1.5.zip` 时，可直接解压并保留目录。打开 `chrome://extensions/` 或 `edge://extensions/`，开启开发者模式，选择“加载已解压的扩展程序”，指向直接包含 `manifest.json` 的目录。
2. 在欢迎页或设置的“提供商”中选择 DeepSeek、Qwen · 通义千问或 OpenAI-compatible。按服务商授权填写基础地址、密钥和模型 ID。千问预设使用国内公共地址，工作空间或其他地域应先改地址。兼容服务使用 Chat Completions。保存后测试工具调用，在侧栏新会话中选中测试过的模型。
3. 使用本地交付的 `hui-tian-demo.zip`，或从 [macOS 演示页面验收分支](https://github.com/CalmBuilder/BrowserNexus/tree/verify/macos-demo) 下载使用原品牌的 [模拟表单包](https://github.com/CalmBuilder/BrowserNexus/raw/256782fa7d1908ae26a64187ad6099ce39588f0e/BrowserNexus-demo-macOS.zip)，解压后在 `demo-kit` 中用 Node.js 24 执行 `node serve.mjs`。此命令也适用于 Windows 和 Linux。在同一台电脑上打开 `http://127.0.0.1:18765/`。每轮打开干净表单和新会话，在普通网页点扩展图标。若 Alt+Shift+N 与浏览器快捷键冲突，可以重新绑定。
4. 保持 Ask（询问），移除站点自动允许。选择智能填单快捷入口或输入 /fill，补充本轮材料后发送。核对预览里的新旧值、缺失项和范围。遇到冲突先澄清，确认无误后点击“确认填写”。点“修改内容”可以输入调整要求，发送后请重新核对。没有按钮时请补齐材料，重新预览。
5. 对照页面逐项复核，不执行保存或提交。停止任务后关闭网页，在终端按 Ctrl+C 停止演示服务，清除演示密钥和临时配置。

## 检查预览和回读

使用内置填单指令，或明确写“先预览，等我确认才写入”。识别到请求后，助手只能读取和准备预览。请在一个标签页操作。后续修改会重新生成预览，更换任务时请开新会话。

- 插件根据模型提供的明细和算式在本地计算结果。逐项对照原件和图片清单，注意漏项、单位、重复金额及归属角色。准确的加法无法保证识别正确。
- 只有当前可执行的预览能确认，10 分钟内有效一次。单独输入“确认填写”也受相同限制。确认后直接填写已核对的值，无需模型重新生成。刷新页面、控件或原值变化、重启扩展后，请重新预览。
- 写入后再读页面。出现差异或中断时先核对页面，已写入的部分不会自动撤销或重放。遇到未完成提示时请检查附件、模型服务和页面，再请求预览。

任意自然语言未必会触发只读预览。询问模式只拦截识别出的部分动作，普通输入也可能触发网页自动保存。仅在获准的无副作用页面演示。不要提供真实敏感数据。

## 使用 PNG 材料

选择能看图的模型，一次拖入本轮全部 PNG 及必要文字文件。等待读取结束，检查文件数量和名称后发送。更正附件时建议在新会话中重新附齐。单个文件最多 25 MiB，一条消息最多 16 个文件和截图，模型服务可能另有限制。识别由选定的模型完成，涉及金额、日期和姓名时请对照原图核实。

若旧版把能看图的兼容模型误判为纯文本，请到“设置 → 提供商”对该模型重新运行“测试模型”，再开新会话附图。测试可能计费。图片损坏时请重新导出，网关报尺寸或格式错误时按提示调整文件。

## 本地开发

Node 24，pnpm 10.34.7。用 `corepack pnpm` 代替版本不一致的全局 pnpm。

```sh
pnpm install --frozen-lockfile
pnpm exec prettier --check .
pnpm lint
pnpm type-check
pnpm test
pnpm build
pnpm zip
```

WXT 生成 dist/ 与 dist-zip/。生产构建排除开发测试面板和自动化检查。开发时使用 pnpm dev。安装 Chrome for Testing 后用 pnpm autorun permission-warnings,welcome,languages,keyboard-a11y,panel-fill,panel-png 做浏览器检查。测试浏览器始终使用 --use-mock-keychain。

- entrypoints/ 和 src/extension/ 负责 MV3 入口、按标签页运行、权限和消息。
- src/side-panel/、src/options/ 和 src/ui/ 负责交互、设置和三套语言资源。
- src/agent/ 的单一智能体通过 src/llm/ 调模型，经 src/browser-control/ 快照和操作网页。src/store/ 保存本机状态。
- pros/nanobrowser/ 仅用于跟踪上游。docs/、tmp/、temp.txt 和 release/ 属于本地资料或产物，均已忽略。
