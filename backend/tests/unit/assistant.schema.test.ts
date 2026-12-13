import { describe, expect, it } from 'vitest';
import { assistantChatSchema } from '../../src/schemas/assistant.schema';

describe('assistantChatSchema', () => {
  it('accepts a bounded conversation ending with a user message', () => {
    expect(
      assistantChatSchema.safeParse({
        messages: [{ role: 'assistant', content: 'Sure.' }, { role: 'user', content: 'Find jazz.' }]
      }).success
    ).toBe(true);
  });

  it('rejects oversized, too-long, or assistant-ended conversation histories', () => {
    expect(assistantChatSchema.safeParse({ messages: [] }).success).toBe(false);
    expect(
      assistantChatSchema.safeParse({
        messages: [{ role: 'user', content: 'x'.repeat(1201) }]
      }).success
    ).toBe(false);
    expect(
      assistantChatSchema.safeParse({
        messages: [{ role: 'assistant', content: 'Please continue.' }]
      }).success
    ).toBe(false);
  });
});
