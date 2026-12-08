import type { ProfileDocument } from '../../api/employeeProfile';
import { shortDay } from '../../shared/profileText';

/** The text buttons on a document row (Shiko, Ngarko). */
export const ACTION =
  'inline-flex h-11 min-w-[84px] items-center justify-center px-3 text-sm font-semibold text-primary-fg hover:text-navy-fg';

/** "Ngarkoi Edon · 3 dhj". */
export const uploadedLine = (d: ProfileDocument) =>
  `Ngarkoi ${d.uploadedBy ?? '—'} · ${shortDay(d.uploadedAt)}`;
