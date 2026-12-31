<p align="center">
  <a href="public/brand/logo-horizontal-dark.png#gh-dark-mode-only"><img src="public/brand/logo-horizontal-dark.png" width="248" alt="慧填 · AI form filling for Chrome and Edge"></a>
  <a href="public/brand/logo-horizontal.png#gh-light-mode-only"><img src="public/brand/logo-horizontal.png" width="248" alt="慧填 · AI form filling for Chrome and Edge"></a>
</p>

<h1 align="center">用一句话填好一张表</h1>

<p align="center">把需求或票据发给慧填，在 Chrome 或 Edge 侧栏核对草稿。点一次确认，慧填就会填写并逐项检查结果。</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
  &nbsp; · &nbsp; v0.1.5 &nbsp; · &nbsp;
  <a href="https://github.com/zhanglp8181/hui-tian/actions/workflows/ci.yml"><img src="https://github.com/zhanglp8181/hui-tian/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
</p>

<p align="center"><a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4">19 秒实录</a> &nbsp;·&nbsp; <a href="#快速开始">快速开始</a> &nbsp;·&nbsp; <a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/sample-forms.zip">模拟表单</a> &nbsp;·&nbsp; <a href="#本地开发">本地开发</a> &nbsp;·&nbsp; <a href="PRIVACY.md">隐私说明</a></p>

<p align="center">
  <a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4"><img src="assets/readme/purchase.gif" width="100%" alt="慧填 采购申请实录。侧栏预览五项改动，点击确认后写入网页，逐项核对，未提交申请。"></a>
</p>

<p align="center"><a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4"><strong>高清 MP4</strong></a> &nbsp; Chrome 实录 · DeepSeek Flash 1214 · 模拟采购申请 · 中英字幕 · 已剪短等待时间</p>

## 试试视频里的采购单

打开采购申请，在侧栏粘贴这段话。第一次使用可以先看[安装步骤](#快速开始)。

> 采购 4 台会议平板，每台预算 3890 元，期望 2027 年 3 月 12 日到货。保留原仓库。请先预览，等我确认后再填写，不要提交。

| 核对时机 | 视频里发生了什么 |
| --- | --- |
| 确认前 | 左侧待填字段仍为空。右侧把“4 台”拆成数量 `4` 和计量单位 `台`，并标出每个值的依据。 |
| 点击「确认填写」 | 物资名称、数量、单位、到货日和预算单价共 5 项写入网页。仓库保留“总库”，审批号仍为“未审批”。 |
| 填写后 | 慧填 重新读取网页，列出拟填值与实际值。5 项一致，申请没有提交。 |

还有四张模拟表单可试。用日常报销检查多张票据的合计，用付款申请核对收款方，用立项资金申请检查预算，用差旅报销区分出差天数和补贴天数。也可以在自己获准使用的测试页面上试填。

## 快速开始

### 1. 加载扩展

已有 `hui-tian-0.1.5.zip` 时，解压到固定目录。只有源码时，使用 **Node.js 24** 和 **pnpm 10.34.7** 构建。GitHub 的 [Download ZIP](https://github.com/zhanglp8181/hui-tian/archive/refs/heads/main.zip) 提供源码。

```sh
git clone https://github.com/zhanglp8181/hui-tian.git
cd hui-tian
pnpm install --frozen-lockfile
pnpm build
```

打开 `chrome://extensions/` 或 `edge://extensions/`，开启**开发者模式**，选择**加载已解压的扩展程序**。源码构建选择 `dist/`，安装包选择直接包含 `manifest.json` 的目录。把 慧填 固定到工具栏。

### 2. 接入模型

在欢迎页或**设置 → 提供商**选择服务，填写相应的基础地址、API 密钥和模型 ID。先测试工具调用，再打开新会话选中已测试的模型。调用模型可能计费。

| 服务 | 配置要点 |
| --- | --- |
| DeepSeek | 文本填单可从支持工具调用的模型开始。视频使用 `deepseek-v4.1-flash-1214`，通过兼容服务接入。 |
| 通义千问 Qwen | 预设使用国内公共地址。其他地域或工作空间请使用对应地址。附票据图片时选支持视觉输入的模型。 |
| OpenAI-compatible | 选择支持 Chat Completions 和工具调用的服务。填写基础地址，去掉末尾的 `/chat/completions`。 |

### 3. 打开模拟表单

[下载五张模拟表单](https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/sample-forms.zip)，解压后在 `demo-kit` 目录用 Node.js 24 运行以下命令。Windows、macOS 和 Linux 均可使用。

```sh
node serve.mjs
```

用同一台电脑打开 [模拟表单首页](http://127.0.0.1:18765/)，进入“采购申请”。点击工具栏图标或按 <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd>，保持**询问**模式，粘贴上面的示例。试用结束后按 <kbd>Ctrl</kbd> + <kbd>C</kbd> 停止演示服务。扩展本身无需单独部署后台。

## 填写前值得检查的三件事

- **范围**　优先使用「智能填单 · 添加材料」或 `/fill`。直接发消息时，明确写出“先预览，等我确认后再填写”。需要更正时点「修改内容」，以新预览为准。
- **依据**　文字、截图和 PNG 可一起提供。核对票据数量、单价与总额、收款方和费用承担方。插件可按模型提供的明细和算式在本机复算，漏读或重复识别仍需人工排查。
- **页面**　留在原标签页。预览最多有效 10 分钟，仅可确认一次。写入后核对实值，尤其留意网页自动计算和联动修改的字段。

> [!IMPORTANT]
> 首次试用请使用独立浏览器配置和模拟资料。询问模式只能拦截识别出的部分操作，网页也可能在输入时自动保存。模型服务可能收到网页内容、网址、附件和工具结果。扩展不发送使用统计。详见[隐私说明](PRIVACY.md)。

## 常见问题

<details>
<summary>没出现确认按钮，或提示预览失效</summary>

先检查材料缺失、选项冲突和模型连接。刷新页面、修改原值或重启扩展都可能使预览失效。回到目标表单，重新生成并核对预览。手动回复“确认填写”也需要有效预览。
</details>

<details>
<summary>如何上传多张 PNG？</summary>

一次附齐本轮图片，等待读取结束后核对文件名。每个文件最多 25 MiB，每条消息最多 16 个文件和截图，服务商可能另有限制。若视觉模型被识别为纯文本，在提供商设置里重新测试该模型，再开新会话。损坏的图片请重新导出。
</details>

<details>
<summary>写入中断，或页面值和预览不同</summary>

先检查哪些字段已经改变。已写入的部分不会自动撤销或重放。仅针对剩余差异重新预览，核对后再继续。
</details>

## 本地开发

开发时单独运行 `pnpm dev`。全局 pnpm 版本不同时可使用 `corepack pnpm`。

```sh
pnpm exec prettier --check .
pnpm lint
pnpm type-check
pnpm test
pnpm build
pnpm zip
```

生产构建位于 `dist/`，压缩包位于 `dist-zip/`。浏览器回归使用 Chrome for Testing，启动时保留 `--use-mock-keychain`。

```sh
pnpm install-chrome
pnpm autorun permission-warnings,welcome,languages,keyboard-a11y,panel-fill,panel-png
```

| 想了解什么 | 从哪里开始 |
| --- | --- |
| 侧栏、设置和三语界面 | [侧栏](src/side-panel/) · [设置](src/options/) · [语言资源](src/ui/locales/) |
| 预览、校验和写入后核对 | [填单计划](src/agent/fill-plan.ts) · [执行与回读](src/agent/fill-execution.ts) |
| 模型与浏览器如何协作 | [模型接入](src/llm/) · [浏览器控制](src/browser-control/) · [扩展入口](entrypoints/) · [本机存储](src/store/) |

[贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md) · [问题跟踪](https://github.com/zhanglp8181/hui-tian/issues)
