import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL_ID, MODEL_OPTIONS, findModelOption } from '~/utils/models';

describe('MODEL_OPTIONS', () => {
  it('has unique ids', () => {
    const ids = MODEL_OPTIONS.map((option) => option.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(MODEL_OPTIONS.map((option) => [option.id, option] as const))(
    '%s has a label, a cost marker and at least one slug',
    (_id, option) => {
      expect(option.label.trim()).not.toBe('');
      expect(['free', 'paid']).toContain(option.cost);
      expect(option.openRouterModels.length).toBeGreaterThan(0);
    },
  );

  it('defaults to a free option on the list', () => {
    expect(findModelOption(DEFAULT_MODEL_ID)?.cost).toBe('free');
  });

  it('finds nothing for an id that is not on the list', () => {
    expect(findModelOption('gpt-x')).toBeUndefined();
  });
});
