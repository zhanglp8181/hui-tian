<p align="center">
  <a href="public/brand/logo-horizontal-dark.png#gh-dark-mode-only"><img src="public/brand/logo-horizontal-dark.png" width="248" alt="hui-tian · AI form filling for Chrome and Edge"></a>
  <a href="public/brand/logo-horizontal.png#gh-light-mode-only"><img src="public/brand/logo-horizontal.png" width="248" alt="hui-tian · AI form filling for Chrome and Edge"></a>
</p>

<h1 align="center">Turn a short note into a form you can review</h1>

<p align="center">Give hui-tian a note or a receipt in Chrome or Edge. Review the draft, confirm and check the resulting fields.</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong>
  &nbsp; · &nbsp; v0.1.5 &nbsp; · &nbsp;
  <a href="https://github.com/zhanglp8181/hui-tian/actions/workflows/ci.yml"><img src="https://github.com/zhanglp8181/hui-tian/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
</p>

<p align="center"><a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4">19-second video</a> &nbsp;·&nbsp; <a href="#quick-start">Quick start</a> &nbsp;·&nbsp; <a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/sample-forms.zip">Sample forms</a> &nbsp;·&nbsp; <a href="#development">Development</a> &nbsp;·&nbsp; <a href="PRIVACY.md">Privacy</a></p>

<p align="center">
  <a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4"><img src="assets/readme/purchase.gif" width="100%" alt="hui-tian previews a purchase request, fills five fields after confirmation and checks the result without submitting."></a>
</p>

<p align="center"><a href="https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/purchase.mp4"><strong>HD video (MP4)</strong></a> &nbsp; Chrome recording with DeepSeek Flash 1214 and sample data. Bilingual captions. Waiting time shortened.</p>

## Try the purchase request

Open the sample purchase form and paste this message in the side panel. For the first run, follow the [setup instructions](#quick-start) below.

> Order 4 conference displays at a budgeted unit price of CNY 3,890. Request delivery on March 12, 2027. Keep the current warehouse. Preview first and wait for my confirmation before filling. Do not submit.

The recording uses the [Chinese version of this request](README.md#试试视频里的采购单). The sample forms have Chinese labels.

| Stage | What to look for |
| --- | --- |
| Preview | The form is unchanged. The panel shows each proposed value and its source. “4 台” maps to the quantity `4` and the unit `台`. |
| Confirm fill | hui-tian writes the item, quantity, unit, delivery date and unit price. The warehouse and approval status stay unchanged. |
| Check the result | The extension reads the page again and compares all five values with the preview. In the recording, all five match. The request remains unsubmitted. |

The sample kit also includes expense reimbursement, payment, project funding and travel expense forms. Try checking receipt totals, distinguishing the payee from the applicant, or comparing travel days with allowance days. You can also use a test page you have permission to edit.

## Quick start

### 1. Load the extension

If you already have `hui-tian-0.1.5.zip`, extract it to a permanent folder. To build from source, use **Node.js 24** and **pnpm 10.34.7**. GitHub’s [Download ZIP](https://github.com/zhanglp8181/hui-tian/archive/refs/heads/main.zip) contains the source code.

```sh
git clone https://github.com/zhanglp8181/hui-tian.git
cd hui-tian
pnpm install --frozen-lockfile
pnpm build
```

Open `chrome://extensions/` or `edge://extensions/`. Enable **Developer mode**, select **Load unpacked** and choose `dist/` or the extracted folder containing `manifest.json`. Pin hui-tian to your toolbar.

### 2. Connect a model

Choose a provider on the welcome page or under **Settings → Providers**. Enter the base URL, API key and model ID. Test tool calling, then start a new conversation with the tested model. Your provider may charge for tests and requests.

| Provider | Setup tip |
| --- | --- |
| DeepSeek | Use a model with tool calling for text requests. The recording uses `deepseek-v4.1-flash-1214` through an OpenAI-compatible service. |
| Qwen | The preset uses the public mainland China endpoint. Check the URL for your region or workspace. Choose a vision model for receipt images. |
| OpenAI-compatible | The service must support Chat Completions and tool calling. Enter the base URL without the trailing `/chat/completions`. |

### 3. Open a sample form

[Download the five sample forms](https://raw.githubusercontent.com/zhanglp8181/hui-tian/main/assets/readme/sample-forms.zip). Extract the archive and run the following command in `demo-kit` with Node.js 24 on Windows, macOS or Linux.

```sh
node serve.mjs
```

Open [the sample site](http://127.0.0.1:18765/) on that computer and select **采购申请** (purchase request). Click the extension icon or press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd>. Keep **Ask** mode on and paste the example above. Stop the sample site with <kbd>Ctrl</kbd> + <kbd>C</kbd> when finished. The extension itself needs no separate backend.

## Before you confirm

- **Check the scope.** Use **Prepare form draft** or `/fill`. For a free-form request, explicitly ask for a preview first. Choose **Request changes** to make a correction and review the new draft.
- **Check the source.** Compare text, screenshots and PNG receipts against the draft. Pay attention to missing or duplicate receipts, units and who bears the cost. The extension recalculates totals locally from the supplied expression. Check the inputs too, since a missing item can still change the total.
- **Stay on the same tab.** A preview can be confirmed once, for up to ten minutes. Compare the final page values with the proposal, especially when a site recalculates fields automatically.

> [!IMPORTANT]
> Try sample data in a separate browser profile first. Ask mode only catches actions it recognizes. Some sites save as you type. The selected model service may receive URLs, page content, attachments and tool results. The extension sends no usage analytics. Read the [privacy notice](PRIVACY.md) before using your own data.

## Troubleshooting

<details>
<summary>The confirmation button is missing or the preview expired</summary>

Check for missing information, conflicting options and model connection errors. Refreshing the page, editing a value or restarting the extension can invalidate the preview. Request a fresh preview on the intended form. Typing “Confirm fill” also requires a valid preview.
</details>

<details>
<summary>How do I attach multiple PNG receipts?</summary>

Attach all images for this request together. Check their names after loading. Each file can be up to 25 MiB, with up to 16 files and screenshots combined per message. Providers may impose lower limits. If a vision model appears as text-only, test it again under Providers and start a new conversation. Re-export damaged files.
</details>

<details>
<summary>Filling stopped midway or a value differs from the preview</summary>

Inspect the page before continuing. Completed changes stay in place. The extension does not retry them automatically. Request a new preview for just the remaining changes.
</details>

## Development

Run `pnpm dev` in a separate terminal for development. Use `corepack pnpm` if your global pnpm version differs from the pinned version.

```sh
pnpm exec prettier --check .
pnpm lint
pnpm type-check
pnpm test
pnpm build
pnpm zip
```

WXT builds the extension in `dist/` and writes ZIP files to `dist-zip/`. Browser checks use Chrome for Testing. Keep `--use-mock-keychain` on all test launches.

```sh
pnpm install-chrome
pnpm autorun permission-warnings,welcome,languages,keyboard-a11y,panel-fill,panel-png
```

| Area | Starting points |
| --- | --- |
| User interface | [Side panel](src/side-panel/) · [Settings](src/options/) · [Translations](src/ui/locales/) |
| Review and confirmation | [Plan validation](src/agent/fill-plan.ts) · [Execution and readback](src/agent/fill-execution.ts) |
| Integration | [Models](src/llm/) · [Browser control](src/browser-control/) · [Entrypoints](entrypoints/) · [Storage](src/store/) |

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Issues](https://github.com/zhanglp8181/hui-tian/issues)
