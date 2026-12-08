import type { ReactNode } from 'react';
import type {
  AbsenceKind,
  LeaveChecks as Checks,
  LeavePreview,
} from '../api/employeeProfile';
import { ABSENCE_LABEL, daysText, formatNumber, rangeText } from './leaveText';

// The result lines of 6.4 as data: a tick or an amber mark and one short
// line each. Drawn by CheckList; none of them blocks the save.

export interface CheckLine {
  ok: boolean;
  text: ReactNode;
}

const workLine = (c: Checks): CheckLine => {
  if (c.work.ok) {
    return { ok: true, text: 'Asnjë detyrë me afat nuk bie në këto ditë.' };
  }
  const items = c.work.items.slice(0, 3);
  const more = c.work.items.length - items.length;
  return {
    ok: false,
    text: (
      <>
        Bie në këto ditë:{' '}
        {items.map((w, i) => (
          <span key={`${w.type}-${w.id}`}>
            {i > 0 && ' · '}
            <b>{w.title}</b>
            {w.context ? ` (${w.context})` : ''}, {rangeText(w.on, w.on)}
          </span>
        ))}
        {more > 0 && ` · edhe ${more}`}.
      </>
    ),
  };
};

/** The lines for a kind and its checks (dialog, request card). */
export function checkLines(
  kind: AbsenceKind,
  c: Checks,
  extra: { sickUsed?: number; sickOf?: number } = {},
): CheckLine[] {
  const lines: CheckLine[] = [];
  if (c.balance) {
    lines.push(
      c.balance.ok
        ? {
            ok: true,
            text: (
              <>
                Ka ditë të mjaftueshme. Pas aprovimit i mbeten{' '}
                <b>{daysText(c.balance.leftAfter)}</b>.
              </>
            ),
          }
        : {
            ok: false,
            text: (
              <>
                Kërkon <b>{daysText(c.balance.short)}</b> më shumë se sa i kanë
                mbetur ({formatNumber(c.balance.left)}).
              </>
            ),
          },
    );
  }
  if (c.notice) {
    lines.push(
      c.notice.ok
        ? { ok: true, text: `Kërkuar ${c.notice.daysAhead} ditë përpara.` }
        : {
            ok: false,
            text:
              c.notice.daysAhead < 0
                ? 'Kërkesë për ditë që kanë kaluar.'
                : `Kërkesë e vonë: ${c.notice.daysAhead} ditë përpara (duhen ${c.notice.required}).`,
          },
    );
  }
  if (c.leje) {
    lines.push(
      c.leje.ok
        ? {
            ok: true,
            text: `Me pagesë, deri në ${daysText(c.leje.max)} sipas ligjit. Nuk hiqet nga pushimi vjetor.`,
          }
        : {
            ok: false,
            text: `Ligji jep ${daysText(c.leje.max)} për këtë arsye; janë zgjedhur ${c.workingDays}.`,
          },
    );
  } else if (kind === 'LEJE') {
    lines.push({
      ok: true,
      text: 'Leja personale është me pagesë dhe nuk hiqet nga pushimi vjetor.',
    });
  }
  if (kind === 'MJEKESOR' && extra.sickUsed !== undefined) {
    const after = extra.sickUsed + c.workingDays;
    const of = extra.sickOf ?? 20;
    lines.push({
      ok: after <= of,
      text: `Pas kësaj ka përdorur ${after} nga ${of} ditë mjekësore me pagesë. Nuk shkruhet asnjë diagnozë.`,
    });
  }
  if (kind === 'PA_PAGESE') {
    lines.push({
      ok: true,
      text: 'Ditët pa pagesë nuk hiqen nga pushimi vjetor. Financa i sheh te lista e muajit.',
    });
  }
  lines.push(workLine(c));
  return lines;
}

/** Already taken days in the range (the server refuses a clash on save). */
export const overlapLine = (p: LeavePreview): CheckLine | null => {
  const o = p.overlaps[0];
  if (!o) return null;
  return {
    ok: false,
    text: `Këto ditë kanë tashmë: ${ABSENCE_LABEL[o.kind]} ${rangeText(o.fromOn, o.toOn)}${o.state === 'KERKUAR' ? ' (në pritje)' : ''}.`,
  };
};
