import { describe, expect, it } from 'vitest';
import { INITIAL, reduce } from '../state';

const preview = '| 字段 | 原值 | 拟填值 |\n| --- | --- | --- |\n| 名称 | 空 | 示例 |\n\n';

describe('fill confirmation', () => {
  it('only suggests a reply for a fresh assistant message and drops it after use or history restore', () => {
    const text = preview + '请点击「确认填写」。';
    const entry = { kind: 'assistant' as const, text, tools: [], at: '', id: 'a' };
    const meta = { seq: 1, conversationId: 'c' };
    const streaming = reduce(INITIAL, { ...meta, type: 'message_update', text, id: 'a' });
    expect(streaming.fillPreviewId).toBeUndefined();
    const ready = reduce(streaming, { ...meta, type: 'message_end', entry });
    expect(ready.fillPreviewId).toBeUndefined();
    const authorized = reduce(streaming, { ...meta, type: 'message_end', entry: { ...entry, canConfirm: true } });
    expect(authorized.fillPreviewId).toBe('a');
    expect(reduce(authorized, { type: 'dismiss-fill' }).fillPreviewId).toBeUndefined();
    expect(
      reduce(authorized, { ...meta, type: 'message_end', entry: { kind: 'user', text, at: '', id: 'b' } })
        .fillPreviewId,
    ).toBeUndefined();
    expect(
      reduce(authorized, {
        ...meta,
        type: 'snapshot',
        status: 'done',
        conversation: null,
        entries: [entry],
        queue: [],
        prompts: [],
      }).fillPreviewId,
    ).toBeUndefined();
  });
});
