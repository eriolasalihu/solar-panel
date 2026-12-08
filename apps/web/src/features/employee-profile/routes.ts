// Profili i punonjësit (docs/profili/PROFILI-SPEC.md 4.2): one page per
// person under Struktura e kompanisë, a tab per address.

export const PROFILE_TAB_PATHS = {
  permbledhje: '',
  personal: 'personal',
  punesimi: 'punesimi',
  pushimet: 'pushimet',
  paga: 'paga',
  dokumentet: 'dokumentet',
} as const;

export const EMPLOYEE_PROFILE_PATHS = {
  PROFILE: '/company/:personId',
  TAB: '/company/:personId/:tab',
} as const;

export type ProfileTabKey = keyof typeof PROFILE_TAB_PATHS;

export const profilePath = (
  personId: number,
  tab: ProfileTabKey = 'permbledhje',
) =>
  `/company/${personId}${PROFILE_TAB_PATHS[tab] ? `/${PROFILE_TAB_PATHS[tab]}` : ''}`;

/** The tab bar, in the spec's order (4.2). */
export const PROFILE_TABS: { key: ProfileTabKey; label: string }[] = [
  { key: 'permbledhje', label: 'Përmbledhje' },
  { key: 'personal', label: 'Profili personal' },
  { key: 'punesimi', label: 'Punësimi' },
  { key: 'pushimet', label: 'Pushimet' },
  { key: 'paga', label: 'Paga dhe bonuset' },
  { key: 'dokumentet', label: 'Dokumentet' },
];
