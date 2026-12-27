/** The parts of the character sheet. Phones show one at a time. */
export const TABS = ['actions', 'spells', 'inventory', 'features', 'background'] as const;
export type Tab = (typeof TABS)[number];

export const BAR_SECTIONS = ['stats', 'actions', 'spells', 'rolls'] as const;
/** Behind "More" in the bottom bar. */
export const MORE_SECTIONS = ['inventory', 'features', 'background'] as const;
export const SECTIONS = [...BAR_SECTIONS, ...MORE_SECTIONS] as const;
export type Section = (typeof SECTIONS)[number];

export const SECTION_LABELS: Record<Section, string> = {
  stats: 'Stats',
  actions: 'Actions',
  spells: 'Spells',
  rolls: 'Rolls',
  inventory: 'Inventory',
  features: 'Features',
  background: 'Background',
};

/**
 * Phones follow `section`; wider screens follow `activeTab`, with stats and rolls always shown.
 * Keeping both means that turning a phone sideways shows the same content.
 */
export interface SectionState {
  section: Section;
  activeTab: Tab;
}

export const INITIAL_SECTION: SectionState = { section: 'stats', activeTab: 'actions' };

const isTab = (section: Section): section is Tab => (TABS as readonly string[]).includes(section);

export function selectSection(state: SectionState, section: Section): SectionState {
  return { section, activeTab: isTab(section) ? section : state.activeTab };
}
