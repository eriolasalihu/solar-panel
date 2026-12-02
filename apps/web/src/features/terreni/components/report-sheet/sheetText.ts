import type {
  AutoCheck,
  AutoCheckCode,
  AutoCheckLevel,
  NoWorkReasonCode,
  ProblemLevelCode,
  ReportStatusCode,
  ReportStatusLabel,
} from '@/features/terreni/shared';
import type { ChipTone } from '../ui';

// The words of the report sheet (docs/terreni-raporti/SPEC.md §6.2 and the
// canvas). Pure, so the sheet, the archive and the PDF say the same thing.

export const STATUS_LABEL: Record<
  ReportStatusLabel,
  { label: string; tone: ChipTone }
> = {
  per_shqyrtim: { label: 'Për shqyrtim', tone: 'primary' },
  miratuar: { label: 'Miratuar', tone: 'success' },
  miratuar_me_korrigjim: { label: 'Miratuar me korrigjim', tone: 'success' },
  kthyer: { label: 'Kthyer për korrigjim', tone: 'danger' },
  zevendesuar: { label: 'Zëvendësuar', tone: 'soft' },
};

export const CHECK_TITLE: Record<AutoCheckCode, string> = {
  vendi: 'Vendi',
  sasia: 'Sasia',
  radha: 'Radha e punës',
  fotot: 'Fotot',
  ritmi: 'Ritmi',
  koha: 'Koha',
};

const CHECK_ORDER: AutoCheckCode[] = [
  'vendi',
  'sasia',
  'radha',
  'fotot',
  'ritmi',
  'koha',
];
const LEVEL_RANK: Record<AutoCheckLevel, number> = { block: 0, warn: 1, ok: 2 };

/** Failed first (block, then warn), each group in the spec's order. */
export const sortChecks = (checks: AutoCheck[]) =>
  [...checks].sort(
    (a, b) =>
      LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
      CHECK_ORDER.indexOf(a.code) - CHECK_ORDER.indexOf(b.code),
  );

/** The panel's heading and tone, from the worst level. */
export const checksHeading = (checks: AutoCheck[], decided: boolean) => {
  const blocks = checks.filter((c) => c.level === 'block').length;
  const warns = checks.filter((c) => c.level === 'warn').length;
  const ok = checks.length - blocks - warns;
  const summary = `Kontrolli automatik · ${ok} nga ${checks.length} në rregull`;
  if (blocks) {
    return {
      tone: 'bad' as const,
      title: decided
        ? `${blocks} ${blocks === 1 ? 'pikë ndalonte' : 'pika ndalonin'} miratimin`
        : `${blocks} ${blocks === 1 ? 'pikë ndalon' : 'pika ndalojnë'} miratimin`,
      summary,
    };
  }
  if (warns) {
    const n = `${warns} ${warns === 1 ? 'pikë' : 'pika'}`;
    return {
      tone: 'warn' as const,
      title: decided
        ? `${n} për t'u parë në dërgim`
        : `${n} për t'u parë para miratimit`,
      summary,
    };
  }
  return {
    tone: 'good' as const,
    title:
      checks.length === 1
        ? 'Kontrolli në rregull'
        : `Të ${checks.length} kontrollet në rregull`,
    summary,
  };
};

export const PROBLEM_LABEL: Record<
  Exclude<ProblemLevelCode, 'none'>,
  { label: string; tone: ChipTone }
> = {
  note: { label: 'Vërejtje · nuk ndalon punën', tone: 'warning' },
  blocking: { label: 'Ndalon punën', tone: 'danger' },
};

export const NO_WORK_REASON: Record<NoWorkReasonCode, string> = {
  shi: 'Mot i keq (shi, borë, erë)',
  material: 'Mungon materiali',
  ekipi: 'Mungon ekipi',
  vendim: 'Pritet një vendim',
  tjeter: 'Arsye tjetër',
};

/** "1 punëtor", "6 punëtorë" */
export const crewLabel = (n: number) =>
  n === 1 ? '1 punëtor' : `${n} punëtorë`;

/** The third step of "Rrjedha e raportit". */
export const decidedLabel = (status: ReportStatusCode) =>
  status === 'APPROVED'
    ? 'Miratuar dhe ruajtur në Arkiv'
    : status === 'REJECTED'
      ? 'Kthyer për korrigjim'
      : 'Vendimi i inxhinierit';
