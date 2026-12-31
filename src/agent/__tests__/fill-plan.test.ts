import { describe, it, expect, vi } from 'vitest';
import type { FormView, FormControl } from '@src/browser-control';
import { review, ready, sameForm } from '../fill-plan';
import { executePlan, preview, PLAN_TTL } from '../fill-execution';
import type { LayerPort } from '../ports';
const control = (ref: string, name: string, role = 'textbox', value = '', states: string[] = []): FormControl => ({
  ref,
  identity: 'id-' + ref,
  name,
  role,
  value,
  states,
});
const page: FormView = {
  tabId: 12,
  url: 'https://example.test/',
  controls: [
    control('a1', '总额'),
    control('a2', '金额', 'spinbutton', '', 'min=0 step=0.5'.split(' ')),
    control('a3', '承担单位'),
    control('a4', '备注'),
    control('a5', '原值', 'textbox', '3', ['readonly']),
    control('a6', '日期', 'date'),
    { ...control('a7', '计量单位', 'combobox'), choices: '"个", "盒"' },
    control('a8', '合计'),
    control('a9', '类别 · 否', 'radio', 'false'),
  ],
};
const m = {
  user: '金额 4.5，明细 10，5.25，2。采购 4 盒。备注 A|B。2027 年 1 月 3 日。',
  files: new Map([['photo.png', { id: 'p' }]]),
  today: '2026-12-31',
  duplicate: false,
};
const direct = { ref: 'a2', source: 'user', evidence: '4.5', value: '4.5', status: 'direct' };
const total = { ...direct, ref: 'a1', value: '5', formula: '10+5.25*2', status: 'calculated' };
const make = (...fields: unknown[]) => review({ fields, issues: [] }, page, m);
describe('reviewed fill', () => {
  it('recomputes derived values instead of copying an inconsistent model total', () => {
    const p = make(total);
    expect(p.rows[0].value).toBe('20.50');
    expect(preview(p, 'zh_CN')).toContain('20.50');
  });
  it('binds exact source labels, preserves unknown optional fields', () => {
    const r = make(
      { ...direct, ref: '承担单位', source: 'photo.png', value: 'Acme', evidence: '购买方 Acme' },
      { ...direct, ref: '计量单位', value: '盒' },
    );
    expect(r.rows[0]).toMatchObject({ status: 'uncertain', value: '' });
    expect(r.rows[1].status).toBe('direct');
    expect(ready(r)).toBe(true);
  });
  it('rejects invalid ranges, unknowns, uncovered evidence and disallowed controls', () => {
    for (const bad of [
      { ref: 'a404' },
      { ref: 'a5' },
      { ref: 'a2', value: '5.25' },
      { ref: 'a7', value: 'A' },
      { ref: 'a6', value: '2027-02-30' },
      { source: 'foreign.png' },
      { ref: 'a1', value: '5000' },
      { value: '-3' },
      { status: 'calculated', formula: '20+80' },
      { status: 'calculated', formula: '@a8' },
    ]) {
      expect(() => make({ ...direct, ...bad })).toThrow();
    }
    expect(() => make(direct, direct)).toThrow();
  });
  it.each(['missing', 'conflict'])('blocks %s and duplicate materials', status => {
    expect(ready(make({ ...direct, status }, total))).toBe(false);
    expect(ready(review({ fields: [direct], issues: [] }, page, { ...m, duplicate: true }))).toBe(false);
    expect(ready(review({ fields: [total], issues: ['no'] }, page, m))).toBe(false);
  });
  it('preserves dates, direct quotations, and literal markdown', () => {
    const p = make({ ...direct, ref: '日期', value: '2027-01-03' }, { ...direct, ref: '备注', value: 'A|B' });
    expect(preview(p, 'zh_CN')).toContain('A\\|B');
  });
  it('checks explicit counts, date operands and dependencies', () => {
    expect(() => review({ fields: [direct], issues: [] }, page, { ...m, user: m.user + '只填这两项' })).toThrow(
      'Expected exactly',
    );
    expect(() => make({ ...total, formula: 'days(2026-02-02,2026-02-03)' })).toThrow('source date');
    expect(() => make(total, { ...total, ref: 'a8', formula: '5-0' })).toThrow('subtotal');
    expect(make(total, { ...total, ref: 'a8', formula: '@a1-0' }).rows[1].value).toBe('20.50');
  });
  it('requires a complete image inventory, supports local file ids, checks operands against the cited material', () => {
    const files = new Map([...m.files, ['b.png', { id: 'q' }] as const]);
    const fields = [{ ...total, source: 'p, b.png', formula: '8+11', evidence: 'fees' }];
    const docs = [
      { file: 'p', facts: 'first 8' },
      { file: 'b.png', facts: 'second 11' },
    ];
    const run = (documents: typeof docs) => review({ fields, documents, issues: [] }, page, { ...m, files });
    expect(() => run([])).toThrow('every image');
    expect(() => run([docs[0], docs[0]])).toThrow('every image');
    expect(() => run([docs[0], { ...docs[1], facts: 'other 9' }])).toThrow('operand');
    const plan = run(docs);
    expect(plan.rows[0]).toMatchObject({ value: '19.00', source: 'photo.png, b.png' });
    expect(preview(plan, 'en')).toContain('photo.png · first 8');
    expect(preview(plan, 'zh_TW')).toContain('填寫預覽');
  });
  it('keeps a code and the corresponding entity name separate', () => {
    const form = { ...page, controls: [control('a1', '名称')] };
    const fields = [{ ...direct, ref: 'a1', value: 'R-204' }];
    expect(() => review({ fields, issues: [] }, form, { ...m, user: '只有编码 R-204' })).toThrow('code');
    expect(ready(review({ fields, issues: [] }, form, { ...m, user: '名称 R-204' }))).toBe(true);
  });
  it('validates explicit magnitude conversions against the original source', () => {
    const run = (formula: string) =>
      review({ fields: [{ ...total, formula }], issues: [] }, page, { ...m, user: '18.25 万元' });
    expect(run('18.25 * 10000').rows[0].value).toBe('182500.00');
    expect(() => run('18.25 * 100000000')).toThrow();
    expect(() => run('18.25 + 0')).toThrow();
  });
  it('distinguishes a whole-form request from an explicit subset', () => {
    const form = { ...page, controls: [page.controls[1], control('a4', '*事项', 'combobox', '请选择')] };
    const run = (scope: string) => review({ fields: [direct], issues: [] }, form, { ...m, user: m.user + scope });
    expect(() => run('填写当前登记表')).toThrow('required refs');
    expect(ready(run('填写当前登记表，只填金额'))).toBe(true);
  });
  it('resolves named calculation dependencies only on a unique prior computed row', () => {
    const controls = [{ ...page.controls[0], name: '*总额(含税)' }, page.controls[7]];
    const run = (formula: string, duplicates = false) =>
      review(
        { fields: [total, { ...total, ref: 'a8', formula }], issues: [] },
        { ...page, controls: duplicates ? [...controls, control('a9', '总额(含税)')] : controls },
        m,
      );
    expect(run('@总额(含税)-0.00').rows[1].value).toBe('20.50');
    expect(() => run('@总额(含税)-0', true)).toThrow('ambiguous');
    expect(() => run('@总额(含税)2')).toThrow();
    expect(() => run('@合计')).toThrow();
  });
  it('shows a blocking issue even if its supporting image inventory is incomplete', () => {
    const files = new Map([...m.files, ['b.png', { id: 'q' }] as const]);
    const p = review({ fields: [direct], issues: ['identity conflict'], documents: [] }, page, { ...m, files });
    expect(ready(p)).toBe(false);
    expect(preview(p, 'en')).toContain('identity conflict');
    expect(p.rows).toHaveLength(0);
  });
  it('blocks a conflicting read-only identifier even when the model omits that control', () => {
    const form = {
      ...page,
      controls: [page.controls[1], control('a10', '设备标识尾号', 'textbox', '0059', ['readonly'])],
    };
    const run = (digits: string) =>
      review({ fields: [direct], issues: [] }, form, { ...m, user: m.user + '标识尾号 ' + digits });
    expect(ready(run('0059'))).toBe(true);
    const blocked = run('59');
    expect(ready(blocked)).toBe(false);
    expect(preview(blocked, 'zh_CN')).toContain('设备标识尾号');
    expect(preview(blocked, 'en')).not.toContain('0059');
  });
  it('compares document and node identity independently of ref reallocation', () => {
    expect(sameForm(page, { ...page, controls: page.controls.map(c => ({ ...c, ref: 'new-' + c.ref })) })).toBe(true);
    for (const changes of [{ identity: 'other' }, { value: 'change' }, { states: ['readonly'] }, { name: 'new' }])
      expect(sameForm(page, { ...page, controls: page.controls.map(c => ({ ...c, ...changes })) })).toBe(false);
  });
  it('fails closed on a stale page, expiry or incomplete readback and never replays input', async () => {
    const p = make(direct);
    const call = vi.fn(async () => ({ ok: true, text: '' }));
    let current: FormView | undefined = { ...page, url: 'new' };
    const layer: LayerPort = {
      call,
      form: () => current,
      tabs: async () => ({ activeTabId: 12, tabs: [{ url: page.url, tabId: 12, active: true, title: 'x' }] }),
      wrap: s => s,
      tabInfo: () => null,
    };
    const intent = vi.fn(async () => {});
    const apply = () => executePlan(p, layer, new AbortController().signal, intent);
    expect((await apply()).ok).toBe(false);
    current = undefined;
    expect((await apply()).ok).toBe(false);
    current = page;
    p.created -= PLAN_TTL + 1;
    expect((await apply()).ok).toBe(false);
    expect(intent).not.toHaveBeenCalled();
    p.created = Date.now();
    expect((await apply()).ok).toBe(false);
    expect(intent).toHaveBeenCalledTimes(1);
    expect(call.mock.calls.filter(c => (c as unknown[])[0] === 'fill_form')).toHaveLength(1);
  });
});
