import { DAMAGE_LOCATIONS } from '@/config/stock';
import type { IDamageReport, IStockRequest } from '@/interfaces';
import { formatQuantity } from './formatQuantity';

/** "24 copë Panel solar 550 W". */
export const requestWhat = (r: IStockRequest) =>
  `${formatQuantity(r.quantity, r.product.unit)} ${r.product.name}`;

/** " për Shtëpi private, Fushë Kosovë", or '' without a project. */
const forProject = (r: IStockRequest) =>
  r.project ? ` për ${projectPlace(r.project)}` : '';

/**
 * "Shtëpi private, Fushë Kosovë": the project with its place, unless its
 * title already ends with it ("Hala tregtare, Prishtinë" stays as it is).
 */
export const projectPlace = (p: { title: string; location: string | null }) =>
  p.location && !p.title.toLowerCase().includes(p.location.toLowerCase())
    ? `${p.title}, ${p.location}`
    : p.title;

/** "Rroni kërkon 24 copë Panel solar 550 W për Shtëpi private, Fushë Kosovë". */
export const requestSentence = (r: IStockRequest) =>
  `${r.requestedBy.fullName} kërkon ${requestWhat(r)}${forProject(r)}`;

/** "Kërkesa juaj për 24 copë Panel solar 550 W për Shtëpi private". */
export const ownRequestSentence = (r: IStockRequest) =>
  `Kërkesa juaj për ${requestWhat(r)}${forProject(r)}`;

/** "2 copë Panel solar 550 W". */
export const damageWhat = (r: IDamageReport) =>
  `${formatQuantity(r.quantity, r.product.unit)} ${r.product.name}`;

/** "Rroni raportoi 2 copë Panel solar 550 W të dëmtuara (në depo)". */
export const damageSentence = (r: IDamageReport) =>
  `${r.reportedBy.fullName} raportoi ${damageWhat(r)} të dëmtuara (${DAMAGE_LOCATIONS[r.location].phrase})`;

/** The picture of a damage report: its first photo, else the product's. */
type DamageCover =
  | { kind: 'damage'; url: string; count: number }
  | { kind: 'product'; url: string }
  | { kind: 'none' };

export const damageCover = (r: IDamageReport): DamageCover => {
  const [first] = r.photos;
  if (first) return { kind: 'damage', url: first.url, count: r.photos.length };
  return r.product.imageUrl
    ? { kind: 'product', url: r.product.imageUrl }
    : { kind: 'none' };
};
