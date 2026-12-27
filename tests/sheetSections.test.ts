import { describe, expect, it } from 'vitest';
import {
  BAR_SECTIONS,
  INITIAL_SECTION,
  MORE_SECTIONS,
  SECTION_LABELS,
  SECTIONS,
  TABS,
  selectSection,
} from '~/utils/sheetSections';

describe('sheet sections', () => {
  it('reaches every section from the bar or from More', () => {
    expect([...BAR_SECTIONS, ...MORE_SECTIONS]).toEqual([...SECTIONS]);
    expect(Object.keys(SECTION_LABELS)).toEqual([...SECTIONS]);
  });

  it('opens on stats, with the actions tab', () => {
    expect(INITIAL_SECTION).toEqual({ section: 'stats', activeTab: 'actions' });
  });

  it.each(TABS)('sets both the section and the tab for %s', (tab) => {
    expect(selectSection(INITIAL_SECTION, tab)).toEqual({ section: tab, activeTab: tab });
  });

  it.each(['stats', 'rolls'] as const)('leaves the tab alone for %s', (section) => {
    const state = selectSection(INITIAL_SECTION, 'spells');
    expect(selectSection(state, section)).toEqual({ section, activeTab: 'spells' });
  });
});
