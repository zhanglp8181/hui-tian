import type { FormControl, FormView } from '@src/browser-control';
import { attachmentMime } from '@src/store/attachments';
import { activeBranch, getBlob } from '@src/store/conversations';
import { attachmentRefs, userText } from './display';
import { calculate } from './calculate';
import { planInput } from './fill-tools';
import type { Proposal } from './fill-tools';

export interface Materials {
  user: string;
  files: Map<string, { id: string; text?: string }>;
  today: string;
  duplicate: boolean;
}
export async function materials(conversationId: string, vision: boolean): Promise<Materials> {
  const files: Materials['files'] = new Map();
  const digests = new Set<string>();
  let duplicate = false;
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  const texts: string[] = [];
  for (const e of (await activeBranch(conversationId)).reverse()) {
    if (e.type !== 'message' || e.message.role !== 'user' || e.appOwned) continue;
    texts.push(userText(e));
    const refs = attachmentRefs(e);
    for (const ref of refs) {
      const blob = await getBlob(ref.id);
      if (!blob || blob.conversationId !== conversationId || files.size >= 16) throw Error('Attachment unavailable');
      const image = attachmentMime(blob.name, blob.mimeType).startsWith('image/');
      if (image && !vision) throw Error('Image unavailable');
      const digest = String(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.data.arrayBuffer())));
      duplicate ||= digests.has(digest) || files.has(ref.name);
      digests.add(digest);
      files.set(ref.name, { id: ref.id, text: image ? undefined : await blob.data.slice(0, 200000).text() });
    }
    if (refs.length || texts.length >= 8) break;
  }
  return { files, user: texts.reverse().join('\n'), today, duplicate };
}

export type ReviewRow = Proposal['fields'][number] & { control: FormControl };
export interface FillPlan {
  page: FormView;
  documents: NonNullable<Proposal['documents']>;
  rows: ReviewRow[];
  issues: string[];
  conflictingLabel?: string;
  created: number;
}

export const writable = (row: ReviewRow) => row.status === 'direct' || row.status === 'calculated';
export const ready = (plan: FillPlan) =>
  !plan.issues.length && plan.rows.some(r => writable(r) && r.value !== r.control.value);
const clean = (s: string) => s.replace(/[\s,，]/g, '').toLowerCase();
function supported(source: string, value: string) {
  if (clean(source).includes(clean(value))) return true;
  if (/^\d{4}-\d\d-\d\d$/.test(value)) {
    const [y, m, d] = value.split('-');
    return new RegExp(`${y}[-/.年]0?${Number(m)}[-/.月]0?${Number(d)}(?!\\d)`).test(clean(source));
  }
  return false;
}
function requestedCount(text: string) {
  const count =
    /(?:只填|只需填|共填|仅填|僅填)(?:写|寫)?(?:这|這|以上|上述)?\s*(\d{1,2}|[一二两兩三四五六七八九十])\s*(?:项|項|个字段|個欄位)|\b(?:only|exactly)\s+(\d{1,2})\s+fields?\b/i.exec(
      text,
    );
  if (!count) return;
  const n = count[1] || count[2];
  return Number(n) || '零一二三四五六七八九十'.indexOf(n.replace(/[两兩]/, '二'));
}

function numeric(source: string, value: string) {
  const numbers = source.replace(/(\d)[,，](?=\d{3}\b)/g, '$1').match(/-?\d+(?:\.\d+)?\s*[万亿]?/g) ?? [];
  return numbers.some(raw => {
    const n = raw.trim().replace('万', '*10000').replace('亿', '*100000000');
    try {
      return calculate(n, 8) === calculate(value, 8);
    } catch {
      return false;
    }
  });
}

// Normalize explicit scale factors before checking operands. A bare 12 cannot stand for 12万.
function checkedOperands(formula: string, source: string, ref: string) {
  const expression = formula
    .replace(/@[a-z]+\d+/gi, '')
    .replace(/(\d+(?:\.\d+)?)\s*\*\s*(100000000|10000)(?![\d.])/g, (term, amount, scale) =>
      numeric(source, calculate(amount + '*' + scale, 8)) ? calculate(amount + '*' + scale, 8) : term,
    );
  for (const token of expression.match(/\d+(?:\.\d+)?/g) ?? []) {
    if (!/^(?:0|1|100)(?:\.0+)?$/.test(token) && !numeric(source, token))
      throw Error('Unverified operand for ' + ref + '. Cite each source quantity and conversion factor.');
  }
}

// Match against previously computed, unambiguous controls. Never splice a page label into the arithmetic parser.
function references(expression: string, prior: ReviewRow[], page: FormView) {
  const pieces = expression.split('@');
  let resolved = pieces[0];
  for (const part of pieces.slice(1)) {
    const matches = prior.flatMap(row => {
      if (row.status !== 'calculated') return [];
      const names = [row.ref, row.control.name, row.control.name.replace(/^[*＊]\s*/, '')];
      const name = names.find(s => s && part.startsWith(s) && /^(?:\s*[-+*/%)]|\s*$)/.test(part.slice(s.length)));
      if (
        !name ||
        (name !== row.ref &&
          page.controls.filter(c => c.name.replace(/^[*＊]\s*/, '') === name.replace(/^[*＊]\s*/, '')).length !== 1)
      )
        return [];
      return ['@' + row.ref + part.slice(name.length)];
    });
    if (matches.length !== 1)
      throw Error('Unknown or ambiguous calculation reference. Use @ followed by a prior calculated ref.');
    resolved += matches[0];
  }
  return resolved;
}

// Never let a proposal omit a conflicting locked identifier. Compare as text so leading zeros matter.
function conflictingIdentifier(controls: FormControl[], source: string) {
  const text = source.toLowerCase();
  for (const control of controls) {
    if (!control.states.some(s => s === 'readonly' || s === 'disabled') || !/^[a-z0-9_-]{2,64}$/i.test(control.value))
      continue;
    const name = control.name
      .trim()
      .replace(/^[*＊]\s*/, '')
      .toLowerCase();
    const suffix = /(?:尾号|尾號|尾码|尾碼|末四位|末四码|last four|last 4|ending in)$/i.exec(name)?.[0];
    if (!suffix && !/(?:编号|編號|代码|代碼|编码|編碼|标识|識別碼|账号|帳號|\bcode|\bid|\bnumber)$/.test(name))
      continue;
    const label = suffix ?? name;
    for (const segment of text.split(label).slice(1)) {
      const expected = /^\s*[:：=为為]?\s*["“「]?([a-z0-9_-]{2,64})(?![\w-])/i.exec(segment)?.[1];
      if (expected && expected !== control.value.toLowerCase()) return control.name;
    }
  }
  return undefined;
}

const required = (c: FormControl) => c.states.includes('required') || /^[*＊]/.test(c.name);
function admissible(c: FormControl, value: string) {
  if (!value.trim() || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)) return false;
  if (c.role === 'radio') return value === 'true';
  if (c.role === 'checkbox') return value === 'true' || value === 'false';
  if (c.role === 'date') {
    try {
      return calculate(`days(${value},${value})`) === '0';
    } catch {
      return false;
    }
  }
  if (c.choices && !c.choices.includes(JSON.stringify(value))) return false;
  if (c.role !== 'spinbutton') return true;
  if (!/^-?\d{1,16}(?:\.\d{1,8})?$/.test(value)) return false;
  const attr = (key: string) => c.states.find(s => s.startsWith(key + '='))?.split('=')[1];
  const min = attr('min'),
    max = attr('max'),
    step = attr('step');
  const asInt = (s: string) => BigInt(calculate(s, 8).replace('.', ''));
  const n = asInt(value);
  return (
    !(min && n < asInt(min)) &&
    !(max && n > asInt(max)) &&
    !(step && (asInt(step) <= 0n || (n - asInt(min || '0')) % asInt(step) !== 0n))
  );
}

// Role names are not interchangeable. A heading or a buyer label alone does not establish a separate entity.
const entity = /(?:组织|組織|(?<!计量)单位|(?<!計量)單位|公司|organization|organisation|entity|company)$/i;
const aggregate = /(?:合计|总额|總額|合計|总价|總價|总计|總計|\btotal\b)/i;
export function review(input: unknown, page: FormView, m: Materials): FillPlan {
  const { fields, issues, documents = [] } = planInput.parse(input);
  const plan: FillPlan = { page, issues, documents, created: Date.now(), rows: [] };
  if (m.duplicate) {
    issues.push('duplicate');
    return plan;
  }
  const filename = (s: string) => (m.files.has(s) ? s : ([...m.files].find(([, f]) => f.id === s)?.[0] ?? s));
  const images = [...m.files].filter(([, f]) => f.text === undefined).map(([name]) => name);
  for (const doc of documents) doc.file = filename(doc.file);
  if (
    (images.length > 1 || documents.length) &&
    (documents.length !== images.length || images.some(name => !documents.some(d => d.file === name)))
  ) {
    // A blocking question can safely be shown without a complete inventory. Never display partial files as a full list.
    if (issues.length) return { ...plan, documents: [] };
    throw Error(
      'List every image exactly once in documents with file and facts. Check all images before reporting missing evidence.',
    );
  }
  if (issues.length) return plan;
  const conflict = conflictingIdentifier(page.controls, m.user);
  if (conflict) return { ...plan, conflictingLabel: conflict, issues: [conflict] };
  const used = new Set<string>();
  const toggles = new Set<string>();
  for (const item of fields) {
    const target = item.ref.trim().replace(/^\[|\]$/g, '');
    const normalized = (s: string) =>
      clean(s)
        .replace(/^[*＊]/, '')
        .replace(/[·:：]/g, '');
    const matched = page.controls.filter(c => normalized(c.name) === normalized(target));
    const control = page.controls.find(c => c.ref === target) ?? (matched.length === 1 ? matched[0] : undefined);
    const ref = control?.ref ?? target;
    if (!control || used.has(ref) || control.states.some(x => x === 'readonly' || x === 'disabled'))
      throw Error('Invalid, duplicate or locked ref ' + ref);
    used.add(ref);
    if (control.role === 'radio') {
      const group = control.name.split(' · ')[0];
      if (toggles.has(group)) throw Error('Multiple options for the same radio group');
      toggles.add(group);
    }
    const row: ReviewRow = { ...item, status: item.status || 'direct', ref, control };
    plan.rows.push(row);
    if (!writable(row)) {
      if (row.status === 'conflict' || row.status === 'missing' || required(control))
        issues.push(row.evidence || control.name);
      row.value = '';
      continue;
    }
    const sources = item.source.split(/[,，;；]/).map(s => {
      const name = filename(s.trim());
      if (m.files.has(name)) return name;
      return name.replace(/\s*[(（][^()（）]*[)）]$/, '');
    });
    if (
      !item.evidence.trim() ||
      sources.some(s => !s) ||
      !sources.length ||
      sources.some(s => !['user', 'today'].includes(s) && !m.files.has(s))
    )
      throw Error('Unknown source or no evidence for ' + ref);
    row.source = sources.join(', ');
    const text = sources
      .map(s => (s === 'user' ? m.user : s === 'today' ? m.today : (m.files.get(s)?.text ?? '')))
      .join('\n');
    const image = sources.some(s => m.files.has(s) && m.files.get(s)?.text === undefined);
    const literal = control.role === 'radio' ? control.name.split(' · ').at(-1)! : row.value;
    const facts = documents
      .filter(d => sources.includes(d.file))
      .map(d => d.facts)
      .join('\n');
    const evidence = image ? [item.evidence, facts, text].join('\n') : text;
    const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(literal);
    const label = control.name.replace(/^[*＊\s]+/, '');
    // An identifier is not the corresponding name, even when its exact characters occur in the material.
    if (/(?:名称|名稱|\bname)$/i.test(label) && /[0-9]/.test(literal) && /^[a-z0-9._/-]+$/i.test(literal)) {
      const code = /(?:编码|編碼|代码|代碼|编号|編號|\bcode|\bid)\s*[:：=为為]?\s*["“「]?([\w./-]+)/gi;
      if (Array.from(evidence.matchAll(code)).some(match => clean(match[1]) === clean(literal)))
        throw Error('A code is not a name. Request the corresponding name in issues.');
    }
    if (entity.test(label) && !clean(evidence).includes(clean(label))) {
      if (required(control)) issues.push(control.name + ' ?');
      row.status = 'uncertain';
      row.value = '';
      continue;
    }
    if (item.status === 'calculated' || item.formula) {
      if (!item.formula || !/(?:[+*/%@]|\d\s*-|^days\()/.test(item.formula))
        throw Error('Use original operands in formula for ' + ref);
      row.status = 'calculated';
      const canonical = references(item.formula, plan.rows.slice(0, -1), page);
      const formula = canonical.replace(/@([a-z]+\d+)/gi, (_, id) => {
        const prior = plan.rows.find(r => r !== row && r.status === 'calculated' && r.ref === id);
        if (!prior) throw Error('Unknown calculation reference');
        return prior.value;
      });
      row.formula = formula;
      row.value = calculate(formula, item.places);
      if (/^days\(/.test(item.formula)) {
        if (!image && item.formula.match(/\d{4}-\d\d-\d\d/g)?.some(date => !supported(text, date)))
          throw Error('Unknown source date');
      } else {
        const tokens = canonical.replace(/@[a-z]+\d+/gi, '').match(/\d+(?:\.\d+)?/g) ?? [];
        for (const previous of plan.rows.slice(0, -1)) {
          const claim = fields[plan.rows.indexOf(previous)].value;
          if (
            previous.status === 'calculated' &&
            claim &&
            Number(claim) !== Number(previous.value) &&
            tokens.some(n => Number(n) === Number(claim))
          )
            throw Error('Use @' + previous.ref + ' for the prior calculation, not the model subtotal');
        }
      }
      if (!item.formula.startsWith('days(')) checkedOperands(canonical, evidence, ref);
    } else if (number && aggregate.test(label) && !numeric(text, literal)) {
      throw Error('Derived total requires a formula for ' + ref);
    } else if (control.role !== 'checkbox' && !(number ? numeric(evidence, literal) : supported(evidence, literal))) {
      throw Error(
        'Value absent from cited evidence for ' +
          ref +
          '. For a rule-based choice cite the text filename with the exact option and the supporting evidence.',
      );
    }
    if (!admissible(control, row.value))
      throw Error(
        'Invalid choice, range, step or value for ' +
          ref +
          '. If the source value is invalid, return issues naming it and its constraint; do not round it.',
      );
  }
  if (!plan.rows.length) throw Error('No fields or questions');
  const requiredCount = requestedCount(m.user.split('\n').at(-1) ?? '');
  if (requiredCount && requiredCount !== plan.rows.filter(writable).length)
    throw Error('Expected exactly ' + requiredCount + ' requested fields. Recheck omitted values and extra fields.');
  // For a whole-form request, do not silently drop an empty mandatory field after a failed correction.
  const whole =
    /(?:填(?:写|寫|入|好)?(?:当前|當前|这份|這份|整张|整張|整份|整套|全部).{0,24}[单單表]|fill (?:out )?(?:the )?(?:entire|whole) form)/i;
  const limited = /(?:只|仅|僅)(?:需|要)?填|仅限|僅限|\bonly\b/i;
  if (!requiredCount && whole.test(m.user) && !limited.test(m.user)) {
    const missing = page.controls.filter(
      c =>
        required(c) &&
        !c.states.some(x => x === 'readonly' || x === 'disabled') &&
        (c.role === 'radio'
          ? !page.controls.some(
              other =>
                other.role === 'radio' &&
                other.name.split(' · ')[0] === c.name.split(' · ')[0] &&
                (other.value === 'true' || toggles.has(c.name.split(' · ')[0])),
            )
          : !used.has(c.ref) && /^(?:|请选择|請選擇|select|false)$/i.test(c.value.trim())),
    );
    if (missing.length)
      throw Error(
        'Whole form missing required refs: ' +
          missing.map(c => c.ref).join(', ') +
          '. Cite the source or report issues.',
      );
  }
  return plan;
}

export function sameForm(a: FormView, b: FormView) {
  const comparable = (view: FormView) =>
    JSON.stringify({ ...view, controls: view.controls.map(c => ({ ...c, ref: '' })) });
  return comparable(a) === comparable(b);
}
