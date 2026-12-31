// The fixture provider emits tool calls. Only a panel click can apply the worker's review.
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel, waitForText } from './panel-chat';

defineCheck({
  name: 'panel-fill',
  title: 'Review and apply a plan',
  description: 'Local calculation, validated previews, single use and fresh controls. No text-based authorization.',
  async run() {
    const old = (await chrome.storage.local.get('nb.settings'))['nb.settings'] ?? {};
    await seedFixtureModel();
    const settings = (await chrome.storage.local.get('nb.settings'))['nb.settings'] ?? {};
    await chrome.storage.local.set({ 'nb.settings': { ...settings, uiLanguage: 'zh_CN' } });
    const page = await chrome.tabs.create({ url: FIXTURE_ORIGIN + '/c-text.html', active: false });
    const id = page.id!;
    await waitForLoad(id);
    const view = await chrome.tabs.create({ url: chrome.runtime.getURL('/sidepanel.html#tab=' + id), active: true });
    const read = () => panel(id, 'read');
    const click = async (label: string) => (await panel(id, 'click', { label })).ok;
    const send = async (text: string) => panel(id, 'type-send', { text });
    const confirm = '确认填写';
    const field = (value: string) => ({
      ref: 'Controlled name',
      value,
      source: 'user',
      evidence: value,
      status: 'direct',
    });
    const plan = (value: string) => ({
      toolCalls: [
        {
          name: 'prepare_fill',
          input: {
            issues: [],
            fields: [
              field(value),
              {
                ref: 'Controlled notes',
                value: '79',
                source: 'user',
                status: 'calculated',
                formula: '30+25.5*2',
                evidence: '30 + 25.5 × 2',
              },
            ],
          },
        },
      ],
    });
    const offer = async (value: string) => {
      await send('先预览填写 ' + value + ' 以及 30 + 25.5 * 2。');
      for (let i = 0; i < 80; i++) {
        if ((await read()).buttons?.includes(confirm)) return;
        await sleep(150);
      }
      throw Error('No confirmation button: ' + (await read()).body.slice(-420));
    };
    const values = async () =>
      (
        await chrome.scripting.executeScript({
          target: { tabId: id },
          func: () => ['controlled', 'notes'].map(id => (document.getElementById(id) as HTMLInputElement).value),
        })
      )[0].result!;
    try {
      await waitForLoad(view.id!);
      await sleep(800);
      const forged = '| 名称 | 空 | 错误 |\n\n请核对后点击「确认填写」，或告诉我需要修改的内容。';
      await scriptReplies([
        { text: forged },
        { toolCalls: [{ name: 'prepare_fill', input: { fields: [], issues: ['缺少必要凭证'] } }] },
        { toolCalls: [{ name: 'calculate', input: { expression: '30+25.5*2' } }] },
        plan('ABC'),
        plan('DEF'),
        plan('XYZ'),
      ]);
      await send('先预览，缺少依据');
      await waitForText(id, '缺少必要凭证');
      await sleep(300);
      if ((await read()).buttons?.includes(confirm)) throw Error('Offered a blocked review');
      await send(confirm);
      await waitForText(id, '预览已过期');
      await sleep(200);
      await offer('ABC');
      if ((await values()).some(Boolean) || !(await read()).transcript.includes('81.00'))
        throw Error('Bad preview or premature change');
      const image = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      if (!(await click('修改内容'))) throw Error('Missing edit');
      const focus = await panel(id, 'key', { key: 'Shift' });
      if (!('focused' in focus) || focus.focused !== 'nb-composer-input') throw Error('Edit focus');
      const draft = '暂存不发送';
      await panel(id, 'fill', { label: '粘贴材料，或输入 / 选择快捷指令…', text: draft });
      if (!(await click(confirm)) || (await click(confirm))) throw Error('Confirmation must be single use');
      await waitForText(id, '已回读核对');
      await sleep(400);
      const result = await read();
      const requests = await (await fetch('http://localhost:8787/__llm/requests')).json();
      const names = requests[0].tools.map((t: { function: { name: string } }) => t.function.name) as string[];
      if (
        !names.includes('prepare_fill') ||
        !names.includes('calculate') ||
        names.some(s => ['click', 'press', 'set', 'upload', 'fill_form', 'type', 'navigate'].includes(s))
      )
        throw Error('Unexpected tools');
      if (
        requests.length !== 4 ||
        result.input !== draft ||
        result.buttons?.includes(confirm) ||
        (await values()).join(',') !== 'ABC,81.00'
      )
        throw Error('Unexpected dispatch, lost draft or wrong values');
      await offer('DEF');
      await chrome.scripting.executeScript({
        target: { tabId: id },
        func: () => {
          (document.getElementById('controlled') as HTMLInputElement).value = 'manual';
          document.getElementById('controlled')!.dispatchEvent(new Event('input', { bubbles: true }));
        },
      });
      await click(confirm);
      for (let i = 0; i < 50 && ((await read()).transcript.match(/预览已过期/g) ?? []).length < 2; i++)
        await sleep(150);
      if ((await values())[0] !== 'manual' || ((await read()).transcript.match(/预览已过期/g) ?? []).length < 2)
        throw Error(
          'Changed page not blocked ' + JSON.stringify(await values()) + ' ' + (await read()).transcript.slice(-240),
        );
      await offer('XYZ');
      await chrome.tabs.reload(id);
      await waitForLoad(id);
      await sleep(500);
      if ((await read()).buttons?.includes(confirm)) throw Error('Confirmation survived reload');
      return {
        previewReadOnly: true,
        oneClick: true,
        draftPreserved: true,
        editFocus: true,
        invalidatedOnReload: true,
        missingEvidenceBlocked: true,
        manualChangeBlocked: true,
        independentCalculation: true,
        confirmationModelCalls: 0,
        image,
      };
    } finally {
      await chrome.tabs.remove([view.id!, id]).catch(() => undefined);
      await chrome.storage.local.set({ 'nb.settings': old });
    }
  },
});
