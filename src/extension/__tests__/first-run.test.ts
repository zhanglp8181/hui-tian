import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { closeDb, listShortcuts } from '@src/store';
import { addFirstShortcuts } from '../first-run';

afterEach(async () => {
  vi.unstubAllGlobals();
  await closeDb();
  globalThis.indexedDB = new IDBFactory();
});

describe('first run', () => {
  it('adds unpinned /fill and /summarize shortcuts', async () => {
    vi.stubGlobal('navigator', { language: 'en-US' });
    await addFirstShortcuts();
    const shortcuts = await listShortcuts();
    expect(shortcuts).toHaveLength(2);
    expect(shortcuts.find(s => s.name === 'fill')).toMatchObject({
      id: 'hui-tian-fill',
      pinned: false,
      text: expect.stringContaining('Confirm fill'),
    });
    expect(shortcuts.find(s => s.name === 'summarize')).toMatchObject({
      name: 'summarize',
      description: 'Summarize this page',
      text: 'Summarize this page in a few bullet points.',
      pinned: false,
    });
  });

  it("writes it in the browser's language", async () => {
    vi.stubGlobal('navigator', { language: 'zh-CN' });
    await addFirstShortcuts();
    const shortcuts = await listShortcuts();
    expect(shortcuts.find(s => s.name === 'fill')?.text).toContain('确认填写');
    expect(shortcuts.find(s => s.name === 'summarize')).toMatchObject({
      description: '总结这个页面',
      text: '用几个要点总结这个页面。',
    });
  });
});
