import { TerreniRole } from '@/interfaces';

// The field reporters' phone + PIN login ("Përdoruesit" makes the logins,
// /login/telefon uses them).

/** PIN length for the reporters. */
export const FIELD_PIN = { min: 4, max: 6 } as const;

export const FIELD_WORKER_TEXT = {
  pinWrong: 'Numri ose PIN-i është gabim.',
} as const;

/** The Terreni roles an admin gives on "Përdoruesit" (access-matrix.md §1). */
export const TERRENI_ROLE_LABELS: Record<TerreniRole, string> = {
  [TerreniRole.NONE]: 'Pa qasje në Terreni',
  [TerreniRole.INXHINIER]: 'Inxhinier',
  [TerreniRole.INXHINIER_ASISTENT]: 'Inxhinier asistent',
  [TerreniRole.LEXUES]: 'Vetëm lexim',
};

export const TERRENI_ROLE_DESCRIPTIONS: Record<TerreniRole, string> = {
  [TerreniRole.NONE]: 'Nuk e sheh Terrenin (financa, shitja).',
  [TerreniRole.INXHINIER]:
    'Planifikon, miraton raportet dhe kontrollet, ndryshon sasitë dhe opsionet.',
  [TerreniRole.INXHINIER_ASISTENT]:
    'Shqyrton raportet, shënon hapat dhe kontrollet; nuk ndryshon planin.',
  [TerreniRole.LEXUES]: 'Sheh gjithçka në Terreni, nuk ndryshon asgjë.',
};
