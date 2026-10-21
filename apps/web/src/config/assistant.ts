import {
  IconChartBar,
  IconFileAnalytics,
  IconReportAnalytics,
  type Icon,
} from '@tabler/icons-react';

/**
 * Who sees "Asistenti AI": the owners and the engineer (by their name in
 * Company structure). Stock admins see it too while it is being built.
 * The server will check the same list once the assistant talks to Claude.
 */
export const ASSISTANT_PEOPLE = ['Edon', 'Vigan', 'Rroni'] as const;

export const ASSISTANT_TEXT = {
  title: 'Asistenti AI',
  hello:
    'Jam asistenti i ACE Solar. Pyetmë për projektet, terrenin, stokun ose paratë: të bëj raporte, analiza dhe grafikë. Zgjidh një pyetje ose shkruaj tënden.',
  placeholder: 'Pyet diçka…',
  notConnected:
    'Ende nuk jam lidhur me Claude. Kjo vjen në hapin e ardhshëm; atëherë do të përgjigjem këtu me të dhënat e aplikacionit.',
} as const;

export interface AssistantSuggestion {
  title: string;
  /** The question as it goes to the assistant. */
  prompt: string;
}

/** The three things the assistant does, each with ready questions. */
export const ASSISTANT_GROUPS: {
  key: 'reports' | 'analysis' | 'charts';
  label: string;
  hint: string;
  icon: Icon;
  suggestions: AssistantSuggestion[];
}[] = [
  {
    key: 'reports',
    label: 'Raporte',
    hint: 'Gati për t’u dërguar',
    icon: IconReportAnalytics,
    suggestions: [
      {
        title: 'Raporti i javës',
        prompt:
          'Më përgatit raportin e kësaj jave: projektet, puna në terren, stoku dhe paratë.',
      },
      {
        title: 'Gjendja e një projekti',
        prompt:
          'Më jep gjendjen e Parkut solar në Gjakovë: faza, vonesat, problemet dhe hapi i radhës.',
      },
      {
        title: 'Përmbledhje për klientin',
        prompt:
          'Shkruaj një përmbledhje të shkurtër të përparimit për klientin e projektit.',
      },
    ],
  },
  {
    key: 'analysis',
    label: 'Analiza',
    hint: 'Pse ndodh dhe çka të bëjmë',
    icon: IconFileAnalytics,
    suggestions: [
      {
        title: 'Pse vonohemi?',
        prompt:
          'Cilat projekte vonohen dhe pse? Çka duhet të bëjmë këtë javë që të kthehemi në plan?',
      },
      {
        title: 'Rreziqet e javës',
        prompt:
          'Cilat janë 3 rreziqet më të mëdha këtë javë (terreni, stoku, pagesat, moti)?',
      },
      {
        title: 'Stoku para porosisë',
        prompt:
          'Çka po mbaron në stok dhe çka duhet porositur nga Kina, duke llogaritur kohën e transportit?',
      },
    ],
  },
  {
    key: 'charts',
    label: 'Grafikë',
    hint: 'Numrat me një shikim',
    icon: IconChartBar,
    suggestions: [
      {
        title: 'Përparimi sipas fazave',
        prompt: 'Më trego me grafik përparimin e çdo faze në terren.',
      },
      {
        title: 'Paratë e muajit',
        prompt:
          'Grafik i faturave dhe pagesave të 6 muajve të fundit, me atë që ende pritet.',
      },
      {
        title: 'Plani kundrejt realitetit',
        prompt:
          'Krahaso me grafik datat e planit me parashikimin për çdo projekt.',
      },
    ],
  },
];
