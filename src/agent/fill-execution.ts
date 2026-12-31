import type { FormView, FormControl } from '@src/browser-control';
import type { LayerPort } from './ports';
import { ready, sameForm, writable } from './fill-plan';
import type { FillPlan } from './fill-plan';

export const PLAN_TTL = 10 * 60 * 1000;

const copy = {
  zh_CN: [
    '填写预览',
    '字段',
    '原值',
    '拟填值',
    '依据',
    '待核实，保留原值',
    '请补充或核实后重新预览',
    '检测到重复文件或同名附件，请核对后用新会话重新上传。',
    '请逐项对照原件。仅写入已列出的明确值，其他字段保持不变。',
    '已回读核对',
    '写入或回读未完成，请检查页面，勿重复填写',
    '页面或原值已变化，或预览已过期。未写入，请重新预览。',
    '没有可写入的变更',
    '实值',
    '无法读取',
    '用户',
    '当天',
    '计算',
    '待核对',
    '预览未完成，未写入。请检查材料和模型服务后重新预览。',
  ],
  zh_TW: [
    '填寫預覽',
    '欄位',
    '原值',
    '擬填值',
    '依據',
    '待核實，保留原值',
    '請補充或核實後重新預覽',
    '偵測到重複檔案或同名附件，請核對後用新對話重新上傳。',
    '請逐項對照原件。僅填入列出的明確值，其餘欄位保持不變。',
    '已回讀核對',
    '寫入或回讀未完成，請檢查頁面，勿重複填寫',
    '頁面或原值已變更，或預覽已過期。未寫入，請重新預覽。',
    '沒有可寫入的變更',
    '實值',
    '無法讀取',
    '使用者',
    '當天',
    '計算',
    '待核對',
    '預覽未完成，未寫入。請檢查材料和模型服務後重新預覽。',
  ],
  en: [
    'Review changes',
    'Field',
    'Current',
    'Proposed',
    'Source',
    'Uncertain, keep unchanged',
    'Clarify before previewing again',
    'Duplicate files or names. Review and attach again in a new chat.',
    'Check against the originals. Only explicit values below will be set.',
    'Verified by reading back',
    'Incomplete write or verification. Check the page before doing anything else.',
    'Page or values changed, or review expired. Nothing written. Preview again.',
    'No changes to apply',
    'Actual',
    'Unavailable',
    'User',
    'Today',
    'Computed',
    'Check',
    'Preview incomplete. Nothing written. Check the materials and provider, then preview again.',
  ],
};
function words(locale = 'auto') {
  const lang = locale === 'auto' ? globalThis.navigator?.language || 'en' : locale;
  return lang.startsWith('zh') ? (/tw|hk|hant/i.test(lang) ? copy.zh_TW : copy.zh_CN) : copy.en;
}
export const expired = (locale?: string) => words(locale)[11];
export const incomplete = (locale?: string) => words(locale)[19];

// Keep all cells literal, including Markdown, newlines, and text from a page.
const cell = (s: string) => s.replace(/\r?\n/g, ' ↵ ').replace(/[\\|*_~<>[\]`&]/g, '\\$&') || '—';
function display(c: FormControl, s: string, locale = 'auto') {
  if (c.role !== 'radio' && c.role !== 'checkbox') return s;
  const lang = locale === 'auto' ? globalThis.navigator?.language || 'en' : locale;
  if (!lang.startsWith('zh')) return s === 'true' ? 'Selected' : 'Unselected';
  const traditional = /tw|hk|hant/i.test(lang);
  return s === 'true' ? (traditional ? '已選' : '已选') : traditional ? '未選' : '未选';
}
const table = (headers: string[], rows: string[][]) =>
  [headers, headers.map(() => '---'), ...rows.map(r => r.map(cell))].map(r => '| ' + r.join(' | ') + ' |').join('\n');

export function preview(p: FillPlan, locale?: string) {
  const t = words(locale);
  if (p.conflictingLabel) {
    const question =
      t === copy.zh_CN
        ? '材料与页面只读值不一致，请核实后重新预览。'
        : t === copy.zh_TW
          ? '材料與頁面唯讀值不一致，請核實後重新預覽。'
          : 'The source conflicts with a read-only value on the page. Check it and preview again.';
    return `**${t[6]}**\n\n- ${cell(p.conflictingLabel)} · ${question}`;
  }
  const files = p.documents.map(d => '- ' + cell(d.file) + ' · ' + cell(d.facts)).join('\n');
  if (p.issues.length)
    return `**${t[6]}**\n\n${p.issues.map(s => '- ' + cell(s === 'duplicate' ? t[7] : s)).join('\n')}${files ? '\n\n' + files : ''}`;
  return [
    `**${t[0]}**`,
    table(
      t.slice(1, 5),
      p.rows.map(r => {
        const source = r.source === 'user' ? t[15] : r.source === 'today' ? t[16] : r.source;
        const detail = r.formula ? `${t[17]} · ${r.formula} = ${r.value} · ${source}` : `${source} · ${r.evidence}`;
        return [
          r.control.name,
          display(r.control, r.control.value, locale),
          writable(r) ? display(r.control, r.value, locale) : t[5],
          detail,
        ];
      }),
    ),
    ...(files ? [files] : []),
    ready(p) ? t[8] : t[12],
  ].join('\n\n');
}

async function observe(layer: LayerPort, tabId: number, signal: AbortSignal) {
  const tabs = await layer.tabs();
  if (tabs.activeTabId !== tabId || tabs.tabs.length !== 1 || signal.aborted) return;
  const result = await layer.call('snapshot', { tabId, mode: 'all', window: 'page' }, signal);
  return result.ok ? layer.form?.(tabId) : undefined;
}

function matches(c: FormControl, value: string) {
  if (c.states.includes('invalid')) return false;
  return c.value === value || (c.role === 'spinbutton' && c.value !== '' && Number(c.value) === Number(value));
}

export async function executePlan(
  plan: FillPlan,
  layer: LayerPort,
  signal: AbortSignal,
  beforeWrite: (fields: unknown) => Promise<void>,
  locale?: string,
) {
  const { tabId } = plan.page;
  const stale = { ok: false, text: expired(locale) };
  if (!ready(plan) || Date.now() - plan.created > PLAN_TTL || signal.aborted) return stale;
  const view = await observe(layer, tabId, signal);
  if (!view || !sameForm(plan.page, view) || signal.aborted) return stale;
  const rows = plan.rows.filter(writable);
  const fields = rows
    .filter(r => r.control.value !== r.value)
    .map(r => ({
      target: { ref: view.controls.find(c => c.identity === r.control.identity)!.ref },
      value: ['checkbox', 'radio'].includes(r.control.role) ? r.value === 'true' : r.value,
    }));
  await beforeWrite(fields);
  if (signal.aborted) return stale;
  const result = await layer.call('fill_form', { tabId, fields, observe: 'none' }, signal);
  const after = await observe(layer, tabId, signal).catch(() => undefined);
  return readback(plan, after, result.ok, locale);
}

export function readback(plan: FillPlan, after: FormView | undefined, success: boolean, locale?: string) {
  const t = words(locale);
  let ok = success && after?.url === plan.page.url && after.tabId === plan.page.tabId;
  const rows: string[][] = [];
  for (const control of plan.page.controls) {
    const actual = after?.controls.find(c => c.identity === control.identity);
    const r = plan.rows.find(row => row.control === control && writable(row));
    if (!r && actual?.value === control.value) continue;
    const expected = r?.value ?? control.value;
    const valid = !!actual && actual.name === control.name && matches(actual, expected);
    if (!valid) ok = false;
    rows.push([
      control.name,
      display(control, expected, locale),
      actual ? display(control, actual.value, locale) : t[14],
      valid ? '✓' : t[18],
    ]);
  }
  return { ok, text: `**${ok ? t[9] : t[10]}**\n\n${table([t[1], t[3], t[13], ''], rows)}` };
}
