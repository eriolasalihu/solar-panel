import { Box } from '@mantine/core';
import { cx } from '@/components/common';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import {
  ABSENCE_LABEL,
  ABSENCE_LOOK,
  ABSENCE_TAG,
  monthTitle,
  WEEKDAYS,
  weekdayIndex,
} from '../../shared/leaveText';
import { longDay } from '../../shared/profileText';
import { Open, DayInfo, monthCells } from './calendarDays';

export const MonthGrid = ({
  year,
  month,
  leave,
  days,
  onEmpty,
  onAbsence,
  mini = false,
}: {
  year: number;
  month: number;
  leave: LeavePayload;
  days: Map<string, DayInfo>;
  onEmpty: Open | null;
  onAbsence: (a: Absence) => void;
  mini?: boolean;
}) => {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return (
    <Box
      role='grid'
      aria-label={monthTitle(year, month)}
      className={cx('grid grid-cols-7', mini ? 'gap-0.5' : 'gap-1.5')}
    >
      {WEEKDAYS.map((w) => (
        <Box
          key={w}
          role='columnheader'
          className={cx(
            'text-center font-semibold text-secondary',
            mini ? 'text-[10px]' : 'pb-1.5 text-[12.5px]',
          )}
        >
          {mini ? w.charAt(0) : w}
        </Box>
      ))}
      {monthCells(year, month).map((d) => {
        const out = !d.startsWith(prefix);
        const weekend = weekdayIndex(d) >= 5;
        const info = out ? undefined : days.get(d);
        const a = info?.absence ?? null;
        const holiday = info?.holiday ?? null;
        const today = !out && d === leave.today;
        const n = Number(d.slice(8));
        const look = a ? ABSENCE_LOOK[a.kind] : null;
        const tag = a
          ? a.state === 'KERKUAR'
            ? 'Në pritje'
            : ABSENCE_TAG[a.kind]
          : holiday
            ? 'Festë'
            : null;
        const label = [
          longDay(d),
          a &&
            `${ABSENCE_LABEL[a.kind]}${a.state === 'KERKUAR' ? ', në pritje' : ''}`,
          holiday && `Festë: ${holiday}`,
        ]
          .filter(Boolean)
          .join(' · ');
        const canAdd = Boolean(onEmpty) && !a && !holiday && !weekend && !out;
        const clickable = (Boolean(a) || canAdd) && !out;
        const className = cx(
          'flex flex-col items-center justify-center',
          mini
            ? 'h-7 rounded-[5px] text-[11px]'
            : 'h-16 gap-[3px] rounded-[10px] border',
          !mini && 'border-line',
          weekend && !a && 'bg-surface-muted',
          holiday && !a && 'bg-leave-holiday text-secondary',
          !weekend && !holiday && !a && !mini && 'bg-surface',
          a && look!.soft,
          a && look!.fg,
          a && !mini && (a.state === 'KERKUAR' ? look!.dashed : look!.edge),
          a && mini && a.state === 'KERKUAR' && 'outline-dashed outline-1',
          today && !mini && 'border-2 border-navy',
          clickable && 'cursor-pointer hover:brightness-[0.97]',
        );
        const number = (
          <span
            className={cx(
              'flex items-center justify-center rounded-full font-semibold',
              mini ? 'h-5 w-5' : 'h-7 w-7 text-[15px]',
              today && 'bg-navy text-on-navy',
              !today && out && 'text-tertiary',
              !today && !out && weekend && !a && 'text-secondary',
            )}
          >
            {n}
          </span>
        );
        if (out && mini) return <Box key={d} role='gridcell' aria-hidden />;
        return clickable ? (
          <Box
            component='button'
            type='button'
            key={d}
            role='gridcell'
            aria-label={canAdd ? `${label} · shto mungesë` : label}
            onClick={() => (a ? onAbsence(a) : onEmpty?.(d))}
            className={className}
          >
            {number}
            {!mini && tag && (
              <span className='text-[10.5px] font-bold'>{tag}</span>
            )}
          </Box>
        ) : (
          <Box key={d} role='gridcell' aria-label={label} className={className}>
            {number}
            {!mini && tag && (
              <span className='text-[10.5px] font-bold'>{tag}</span>
            )}
          </Box>
        );
      })}
    </Box>
  );
};
