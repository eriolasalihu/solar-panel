import { SITE_TYPE_LABELS, STAGE_BY_KEY, STAGE_COUNT } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { formatKw } from './formatKw';

/** "Biznes · 50 kW" (or "Hala tregtare · 50 kW"). */
export const projectSubtitle = (
  p: Pick<IProjectListItem, 'siteType' | 'siteDescription' | 'capacityKw'>,
) =>
  [
    p.siteDescription ?? SITE_TYPE_LABELS[p.siteType],
    p.capacityKw != null && formatKw(p.capacityKw),
  ]
    .filter(Boolean)
    .join(' · ');

/** "4/5 · Instalimi" */
export const stageShort = (p: Pick<IProjectListItem, 'stage'>) => {
  const stage = STAGE_BY_KEY[p.stage];
  return `${stage.number}/${STAGE_COUNT} · ${stage.label}`;
};

/** "Faza 4 nga 5: Instalimi" */
export const stageSentence = (p: Pick<IProjectListItem, 'stage'>) => {
  const stage = STAGE_BY_KEY[p.stage];
  return `Faza ${stage.number} nga ${STAGE_COUNT}: ${stage.label}`;
};

/** A phone number as a `tel:` link: spaces and dashes dropped. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** "PDF", "DOCX", "JPG": the file's type in a word. */
export const fileTypeLabel = (name: string) =>
  name.includes('.') ? (name.split('.').pop() ?? '').toUpperCase() : 'SKEDAR';
