import { formatDate } from '@/utils';
import { ABSENCE_LABEL, daysText, rangeText } from './leaveText';
import type {
  AttentionItem,
  ContractType,
  EmployeeDocKind,
} from '../api/employeeProfile';

// The profile's words and dates, as on the boards ("28 shkurt 2027").

/** "28 shkurt 2027" (date-fns writes the month capitalised). */
export const longDay = (day: string) =>
  formatDate(day, 'd MMMM yyyy').toLowerCase();

/** "2 dhj 2026", for the small "Ngarkoi Vigan · 2 dhj 2026". */
export const shortDay = (day: string) =>
  formatDate(day, 'd MMM yyyy').toLowerCase();

/** Whole years from `bornOn` to `today` ("30 vjeç"). */
export const age = (bornOn: string, today: string) => {
  const [by, bm, bd] = bornOn.split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
};

/** "Edhe 83 ditë" / "Sot" / "Kaloi 7 ditë më parë". */
export const daysLeftText = (days: number) =>
  days > 0
    ? `Edhe ${days} ditë`
    : days === 0
      ? 'Sot'
      : `Kaloi ${-days} ditë më parë`;

export const CONTRACT_TYPE_LABEL: Record<ContractType, string> = {
  PA_AFAT: 'Pa afat',
  ME_AFAT: 'Me afat të caktuar',
  PUNE_SPECIFIKE: 'Për punë specifike',
};

export const DOCUMENT_KIND_LABEL: Record<EmployeeDocKind, string> = {
  KONTRATE: 'Kontrata e punës',
  ANEKS: 'Aneks',
  LETERNJOFTIM: 'Kopja e letërnjoftimit',
  DIPLOME: 'Diploma',
  DEKLARATE_PRIMARE: 'Deklarata e punëdhënësit primar',
  CERTIFIKATE: 'Certifikatë',
  RAPORT_MJEKU: 'Raport mjeku',
  TJETER: 'Tjetër',
};

/** The small grey line under a checklist row's name (board 6). */
export const DOCUMENT_KIND_HINT: Partial<Record<EmployeeDocKind, string>> = {
  LETERNJOFTIM: 'E shohin vetëm pronarët',
  DEKLARATE_PRIMARE: 'Për ATK-në',
};

/** "I plotë · 40 orë në javë" / "Me kohë të pjesshme · 20 orë në javë". */
export const hoursText = (hours: number | null) =>
  hours === null
    ? null
    : `${hours >= 40 ? 'I plotë' : 'Me kohë të pjesshme'} · ${hours} orë në javë`;

/** One row of "Kërkon vëmendje": title, line, pill and its one action. */
export function attentionText(item: AttentionItem) {
  switch (item.kind) {
    case 'leave_request':
      return {
        title: `Kërkesë për ${ABSENCE_LABEL[item.absenceKind!].toLowerCase()}`,
        sub: `${rangeText(item.date!, item.endDate!)} · ${daysText(item.count ?? 0)} pune`,
        pill: 'Në pritje',
        tone: 'primary' as const,
        action: 'Vendos',
      };
    case 'carry_unused':
      return {
        title: 'Ditë pushimi nga viti i kaluar',
        sub: `${daysText(item.count ?? 0)} të papërdorura · duhen marrë deri më ${longDay(item.date!)}`,
        pill: daysLeftText(item.days!),
        tone: 'warning' as const,
        action: 'Shiko',
      };
    case 'sick_many':
      return {
        title: 'Shumë ditë pushim mjekësor',
        sub: `${daysText(item.count ?? 0)} këtë vit`,
        pill: `${item.count ?? 0} nga 20`,
        tone: 'warning' as const,
        action: 'Shiko',
      };
    case 'contract_ends':
      return {
        title: 'Afati i kontratës',
        sub: `Mbaron më ${longDay(item.date!)}`,
        pill: daysLeftText(item.days!),
        tone: 'warning' as const,
        action: 'Përgatit',
      };
    case 'contract_ended':
      return {
        title: 'Kontrata ka mbaruar',
        sub: `Mbaroi më ${longDay(item.date!)}`,
        pill: 'Ka mbaruar',
        tone: 'danger' as const,
        action: 'Vendos',
      };
    case 'probation_ends':
      return {
        title: 'Puna provuese',
        sub: `Përfundon më ${longDay(item.date!)}`,
        pill: daysLeftText(item.days!),
        tone: 'warning' as const,
        action: 'Vendos',
      };
    case 'cert_expired':
      return {
        title: `Certifikata «${item.name ?? ''}»`,
        sub: `Skadoi më ${longDay(item.date!)}`,
        pill: 'Skaduar',
        tone: 'danger' as const,
        action: 'Ngarko',
      };
    case 'cert_expires':
      return {
        title: `Certifikata «${item.name ?? ''}»`,
        sub: `Skadon më ${longDay(item.date!)}`,
        pill: daysLeftText(item.days!),
        tone: 'warning' as const,
        action: 'Ngarko',
      };
    case 'document_missing':
    default:
      return {
        title: DOCUMENT_KIND_LABEL[item.documentKind!],
        sub: 'Mungon në dosje',
        pill: 'Mungon',
        tone: 'danger' as const,
        action: 'Ngarko',
      };
  }
}

/** Vlen / Skadon së shpejti / Skaduar (board 2). */
export const CERTIFICATE_LOOK = {
  VLEN: { label: 'Vlen', tone: 'success' },
  SKADON: { label: 'Skadon së shpejti', tone: 'warning' },
  SKADUAR: { label: 'Skaduar', tone: 'danger' },
} as const;
