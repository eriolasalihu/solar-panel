import { Box, FileInput, Select, Skeleton, TextInput } from '@mantine/core';
import { IconPaperclip } from '@tabler/icons-react';
import { cx, DayInput, FormModal } from '@/components/common';
import { initials } from '@/utils';
import type {
  LeavePayload,
  LejeReason,
  ProfilePerson,
} from '../../api/employeeProfile';
import {
  ABSENCE_KINDS,
  ABSENCE_LABEL,
  ABSENCE_LOOK,
  chipDay,
  daysText,
  LEJE_LABEL,
  LEJE_REASONS,
  rangeText,
} from '../../shared/leaveText';
import { PAPER_ACCEPT, type Close, submit } from '../../shared/form';
import { CheckList, useAbsenceForm } from '.';

export interface AbsencePerson {
  id: number;
  fullName: string;
  role: string;
}

export const AbsenceModal = ({
  opened,
  onClose,
  person,
  asOwner,
  fromOn: initialFrom,
  leave,
  people,
}: Close & {
  person: AbsencePerson;
  /** An owner's absence is approved at once; the employee's waits. */
  asOwner: boolean;
  fromOn: string;
  leave: LeavePayload | undefined;
  people: ProfilePerson[];
}) => {
  const {
    kind,
    setKind,
    reason,
    setReason,
    fromOn,
    setFromOn,
    toOn,
    setToOn,
    excluded,
    setExcluded,
    paper,
    setPaper,
    cover,
    setCover,
    note,
    setNote,
    input,
    preview,
    p,
    sick,
    approvedAtOnce,
    save,
    candidates,
    taken,
    lines,
    left,
    coverOptions,
    badRange,
    send,
  } = useAbsenceForm({
    person,
    asOwner,
    initialFrom,
    leave,
    people,
    opened,
    onClose,
  });

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      size='lg'
      title={asOwner ? 'Shto mungesë' : sick ? 'Jam i sëmurë' : 'Kërko pushim'}
      submitLabel={asOwner ? 'Ruaj mungesën' : sick ? 'Ruaj' : 'Dërgo kërkesën'}
      submitColor='navy'
      loading={save.isPending}
      disabled={!input || taken.length === 0 || preview.isFetching}
      summary={
        approvedAtOnce
          ? asOwner
            ? 'Ruhet e aprovuar. Ditët hiqen menjëherë nga numëruesi.'
            : 'Pushimi mjekësor ruhet menjëherë; pronarët njoftohen.'
          : 'Kërkesa pret vendimin e pronarëve. Ditët hiqen vetëm pas aprovimit.'
      }
      onSubmit={submit(send)}
    >
      <Box className='flex items-center gap-3 border-b border-line pb-4'>
        <Box
          aria-hidden
          className='flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[15px] font-bold text-navy-fg'
        >
          {initials(person.fullName)}
        </Box>
        <Box className='flex flex-col gap-0.5'>
          <span className='text-base font-bold'>{person.fullName}</span>
          <span className='text-[13.5px] text-secondary'>
            {person.role}
            {left !== undefined &&
              ` · i mbeten ${daysText(left)} pushim vjetor`}
          </span>
        </Box>
      </Box>

      <Box role='group' aria-labelledby='absence-kind'>
        <Box id='absence-kind' className='mb-2 text-sm font-semibold'>
          Lloji i mungesës
        </Box>
        <Box className='grid grid-cols-2 gap-2.5'>
          {ABSENCE_KINDS.map((k) => (
            <Box
              component='button'
              type='button'
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setExcluded([]);
              }}
              className={cx(
                'flex h-[46px] cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-semibold',
                kind === k
                  ? 'border-[1.5px] border-leave-annual bg-leave-annual-soft text-leave-annual-fg'
                  : 'border border-control-line bg-surface text-default hover:bg-surface-hover',
              )}
            >
              <span
                aria-hidden
                className={cx('h-2.5 w-2.5 rounded-[3px]', ABSENCE_LOOK[k].dot)}
              />
              {ABSENCE_LABEL[k]}
            </Box>
          ))}
        </Box>
      </Box>

      {kind === 'LEJE' && (
        <Select
          label='Arsyeja'
          allowDeselect={false}
          value={reason}
          onChange={(v) => v && setReason(v as LejeReason)}
          data={LEJE_REASONS.map((r) => ({
            value: r,
            label: `${LEJE_LABEL[r]} · ${daysText(leave?.settings.lejeDays[r] ?? 0)}`,
          }))}
        />
      )}

      <Box className='grid grid-cols-2 gap-3'>
        <DayInput
          label='Nga data'
          required
          value={fromOn}
          onChange={(v) => {
            setFromOn(v);
            setExcluded([]);
            if (v && (!toOn || toOn < v)) setToOn(v);
          }}
        />
        <DayInput
          label='Deri më'
          required
          value={toOn}
          minDate={fromOn ? new Date(`${fromOn}T00:00:00`) : undefined}
          onChange={(v) => {
            setToOn(v);
            setExcluded([]);
          }}
          error={badRange ? 'Para datës «Nga»' : undefined}
        />
      </Box>

      <Box className='rounded-[14px] bg-surface-muted px-[18px] py-4'>
        {!p && preview.isFetching ? (
          <Skeleton height={60} />
        ) : !p ? (
          <Box className='text-sm text-secondary'>
            {preview.isError
              ? 'Ditët nuk u llogaritën. Kontrolloni datat.'
              : 'Zgjidhni datat.'}
          </Box>
        ) : (
          <>
            <Box className='flex items-baseline justify-between gap-2.5'>
              <span className='text-[17px] font-bold'>
                {daysText(taken.length)} pune
              </span>
              <span className='text-[12.5px] text-secondary'>
                fundjavat dhe festat nuk numërohen
              </span>
            </Box>
            {candidates.length > 0 && (
              <Box className='mt-3 flex flex-wrap gap-2'>
                {candidates.map((d) => {
                  const on = !excluded.includes(d);
                  return (
                    <Box
                      component='button'
                      type='button'
                      key={d}
                      aria-pressed={on}
                      title={on ? 'Hiqe këtë ditë' : 'Shtoje këtë ditë'}
                      onClick={() =>
                        setExcluded((x) =>
                          on ? [...x, d] : x.filter((y) => y !== d),
                        )
                      }
                      className={cx(
                        'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-[11px] py-[7px] text-[13px] font-semibold',
                        on
                          ? 'bg-navy text-on-navy'
                          : 'border border-dashed border-control-line bg-surface text-secondary line-through',
                      )}
                    >
                      {chipDay(d)}
                    </Box>
                  );
                })}
              </Box>
            )}
            {p.holidays.length > 0 && (
              <Box className='mt-2 text-[12.5px] text-secondary'>
                Festë: {p.holidays.map((h) => rangeText(h, h)).join(', ')}
              </Box>
            )}
            <CheckList
              lines={lines}
              className='mt-3.5 border-t border-line pt-3'
            />
          </>
        )}
      </Box>

      {sick && (
        <FileInput
          label='Raporti i mjekut'
          description={`Opsionale; mund të shtohet më vonë. Kërkohet pas ${leave?.settings.sickPaperAfterDays ?? 3} ditësh.`}
          placeholder='Ngarko raportin e mjekut'
          leftSection={<IconPaperclip size={16} aria-hidden />}
          accept={PAPER_ACCEPT}
          clearable
          value={paper}
          onChange={setPaper}
        />
      )}

      <Box className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
        <Select
          label='Kush e mbulon?'
          data={coverOptions}
          value={cover ?? ''}
          onChange={(v) => setCover(v || null)}
          searchable
          allowDeselect={false}
        />
        <TextInput
          label='Shënim (opsionale)'
          placeholder='P.sh. pushim familjar'
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </Box>
    </FormModal>
  );
};
