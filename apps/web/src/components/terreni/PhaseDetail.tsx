import { Accordion, Box, Button, Text, Textarea } from '@mantine/core';
import {
  IconAlertTriangle,
  IconAlertTriangleFilled,
  IconArrowRight,
  IconCircleCheck,
  IconClipboardText,
  IconPlayerPlay,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useProjectFieldReports,
  useUpdateFieldCheck,
  useUpdateFieldPhase,
  useUpdateFieldSubphase,
} from '@/api/queries';
import {
  Card,
  ConfirmModal,
  EmptyState,
  ListRow,
  StatusPill,
  TagPill,
} from '@/components/common';
import { EngineerSection } from '@/components/engineer';
import { PhaseSketch } from '@/components/field';
import {
  ENGINEER_BUTTON,
  FIELD_CRITICAL_PHASES,
  FIELD_PHASE_STATUS_LOOKS,
  FIELD_PHASE_TITLES,
  FIELD_REPORT_STATUS_LOOKS,
  FIELD_TEXT,
  fieldPhaseNumber,
} from '@/config';
import { useFieldTemplate } from '@/hooks';
import {
  FieldPhaseStatus,
  type FieldPhaseDetail,
  type FieldReport,
} from '@/interfaces';
import { fieldAuthorText, formatDayLabel } from '@/utils';
import PhaseProgressCard from './PhaseProgressCard';
import TickList, { type TickItem } from './TickList';

/** How many of the phase's reports the Faza tab lists. */
const LATEST = 5;

type PhaseDetailProps = {
  projectId: number;
  phase: FieldPhaseDetail;
  onOpenReport: (report: FieldReport) => void;
  /** "Shiko të gjitha": the Raportet tab, filtered to this phase. */
  onShowAllReports: () => void;
  onReport: () => void;
};

/**
 * One phase of a project in the field. One card: the sketch and title,
 * the progress and forecast, the actions ("Raporto" first; "Shëno të
 * kryer" says how many checks are left), and what the phase is for
 * (folded). Then the sub-phases and Rroni's checks (side by side on a wide
 * screen) and the phase's latest reports with "Shiko të gjitha". The
 * risks sit in the card, by what the phase is for.
 */
const PhaseDetail = ({
  projectId,
  phase,
  onOpenReport,
  onShowAllReports,
  onReport,
}: PhaseDetailProps) => {
  const template = useFieldTemplate().phase(phase.phase);
  const updatePhase = useUpdateFieldPhase();
  const tickSub = useUpdateFieldSubphase();
  const tickCheck = useUpdateFieldCheck();
  const [forcing, setForcing] = useState(false);
  // Closing a phase can't be taken back by the team: always asked first
  // (the server refuses it without confirm: true).
  const [closing, setClosing] = useState(false);
  const [reason, setReason] = useState('');

  const checksDone = phase.checks.filter((c) => c.done).length;
  const subsDone = phase.subphases.filter((s) => s.done).length;
  const allChecks = checksDone === phase.checks.length;
  const allSubs = subsDone === phase.subphases.length;
  const critical = FIELD_CRITICAL_PHASES.has(phase.phase);
  // The phase's own reports from the server (not only the project's
  // latest 20): the newest few here, all of them on "Raportet".
  const phaseReports = useProjectFieldReports(projectId, {
    phase: phase.phase,
  });
  const latest = phaseReports.data?.pages[0]?.items.slice(0, LATEST) ?? [];
  const phaseTotal = phaseReports.data?.pages[0]?.counts.all ?? 0;
  const isDone = phase.status === FieldPhaseStatus.DONE;
  // "Shëno të kryer" only near the end: a measured phase (piles, panels,
  // metres) at 90% or more of its total; any other phase with every
  // sub-phase ticked. Before that, "Raporto" is the only action.
  const measured = phase.unit != null && (phase.total ?? 0) > 0;
  const nearEnd = measured ? phase.pct >= 90 : allSubs;

  const subItems: TickItem[] = phase.subphases.map((s) => ({
    key: s.code,
    code: s.code,
    title: s.title,
    description: s.description,
    done: s.done,
    doneAt: s.doneAt,
    doneBy: s.doneBy,
  }));
  const checkItems: TickItem[] = phase.checks.map((c) => ({
    key: String(c.index),
    title: c.label,
    done: c.done,
    doneAt: c.doneAt,
    doneBy: c.doneBy,
  }));

  const markDone = (force = false) =>
    updatePhase.mutate(
      {
        projectId,
        phase: phase.phase,
        done: true,
        confirm: true,
        ...(force ? { force: true, reason: reason.trim() } : {}),
      },
      {
        onSuccess: () => {
          setForcing(false);
          setClosing(false);
          setReason('');
        },
      },
    );

  return (
    <Box className='flex flex-col gap-4'>
      <Card padding='none' className='overflow-hidden'>
        <Box className='flex items-center gap-4 p-4'>
          <PhaseSketch phase={phase.phase} size='sm' className='sm:hidden' />
          <PhaseSketch
            phase={phase.phase}
            size='md'
            className='max-sm:hidden'
          />
          <Box className='min-w-0 flex-1'>
            <Text className='text-sm font-semibold text-secondary'>
              Faza {fieldPhaseNumber(phase.phase)}
            </Text>
            <Text
              component='h2'
              className='text-xl font-bold leading-snug text-navy-fg'
            >
              {template?.title ?? FIELD_PHASE_TITLES[phase.phase]}
            </Text>
            <Box className='mt-2 flex flex-wrap gap-1.5'>
              <StatusPill
                look={FIELD_PHASE_STATUS_LOOKS[phase.status]}
                size='sm'
              />
              {critical && (
                <TagPill
                  label='Kritike'
                  tone='accent'
                  icon={IconAlertTriangleFilled}
                />
              )}
            </Box>
          </Box>
        </Box>
        <Box className='border-t border-line p-4'>
          <PhaseProgressCard phase={phase} bare />
        </Box>
        {!isDone && (
          <Box className='flex flex-col gap-2 border-t border-line p-4'>
            <Box className='flex flex-col gap-2 sm:flex-row'>
              {phase.status === FieldPhaseStatus.NOT_STARTED && (
                <Button
                  size='md'
                  variant='default'
                  className='sm:flex-1'
                  leftSection={<IconPlayerPlay size={18} aria-hidden />}
                  loading={
                    updatePhase.isPending && !updatePhase.variables?.done
                  }
                  onClick={() =>
                    updatePhase.mutate({
                      projectId,
                      phase: phase.phase,
                      status: FieldPhaseStatus.IN_PROGRESS,
                    })
                  }
                >
                  {FIELD_TEXT.startPhase}
                </Button>
              )}
              <Button
                size='md'
                className='sm:flex-1'
                leftSection={<IconClipboardText size={18} aria-hidden />}
                onClick={onReport}
                {...ENGINEER_BUTTON.ink}
              >
                Raporto për këtë fazë
              </Button>
              {nearEnd && (
                <Button
                  size='md'
                  variant='default'
                  className='sm:flex-1'
                  leftSection={<IconCircleCheck size={18} aria-hidden />}
                  disabled={!allChecks}
                  loading={
                    updatePhase.isPending &&
                    Boolean(updatePhase.variables?.done)
                  }
                  onClick={() =>
                    allSubs ? setClosing(true) : setForcing(true)
                  }
                  aria-describedby={
                    allChecks ? undefined : `checks-${phase.phase}`
                  }
                >
                  {FIELD_TEXT.markPhaseDone}
                </Button>
              )}
            </Box>
            {nearEnd && !allChecks && (
              <Text
                id={`checks-${phase.phase}`}
                className='text-center text-xs text-secondary sm:text-right'
              >
                Për ta mbyllur fazën: shëno kontrollet e inxhinierit (
                <a
                  href={`#kontrollet-${phase.phase}`}
                  className='font-semibold text-primary-fg underline-offset-2 hover:underline'
                >
                  {checksDone} nga {phase.checks.length}
                </a>
                ).
              </Text>
            )}
          </Box>
        )}
        {template?.risks && (
          <Box className='flex items-start gap-2 border-t border-line bg-warning-soft/50 px-4 py-3'>
            <IconAlertTriangle
              size={18}
              aria-hidden
              className='mt-0.5 shrink-0 text-warning-fg'
            />
            <Text className='text-sm text-default'>
              <span className='font-semibold'>Rreziqet: </span>
              {template.risks}
            </Text>
          </Box>
        )}
        {template && (
          <Accordion
            chevronSize={20}
            classNames={{
              item: 'border-0 border-t border-line',
              control: 'min-h-[48px] px-4 hover:bg-surface-hover',
              label: 'text-base font-semibold text-default',
              content: 'flex flex-col gap-3 px-4 pb-4 pt-0',
            }}
          >
            <Accordion.Item value='about'>
              <Accordion.Control>Qëllimi, kush dhe pajisjet</Accordion.Control>
              <Accordion.Panel>
                {[
                  ['Qëllimi', template.goal],
                  ['Kush', template.who],
                  ['Pajisjet', template.equipment],
                ].map(([label, text]) => (
                  <Box key={label}>
                    <Text className='text-sm font-semibold text-secondary'>
                      {label}
                    </Text>
                    <Text className='text-base text-default'>{text}</Text>
                  </Box>
                ))}
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        )}
      </Card>

      <Box className='grid gap-4 xl:grid-cols-2 xl:items-start'>
        <EngineerSection
          title={`Nënfazat (${subsDone} nga ${phase.subphases.length})`}
        >
          <TickList
            items={subItems}
            busyKey={tickSub.isPending ? tickSub.variables?.code : null}
            onToggle={(item, done) =>
              tickSub.mutate({ projectId, code: item.key, done })
            }
          />
        </EngineerSection>

        <EngineerSection
          id={`kontrollet-${phase.phase}`}
          title={`Kontrolli i inxhinierit (${checksDone} nga ${phase.checks.length})`}
        >
          <TickList
            items={checkItems}
            busyKey={
              tickCheck.isPending ? String(tickCheck.variables?.index) : null
            }
            onToggle={(item, done) =>
              tickCheck.mutate({
                projectId,
                phase: phase.phase,
                index: Number(item.key),
                done,
              })
            }
          />
        </EngineerSection>
      </Box>

      <EngineerSection
        title={`Raportet e fazës${phaseReports.data ? ` (${phaseTotal})` : ''}`}
      >
        {phaseReports.isLoading ? null : latest.length === 0 ? (
          <EmptyState>{FIELD_TEXT.noReportsYet}</EmptyState>
        ) : (
          <Box className='flex flex-col gap-2'>
            <Box component='ul' className='flex flex-col gap-2'>
              {latest.map((r) => (
                <li key={r.id}>
                  <ListRow
                    title={<span className='line-clamp-2'>{r.workDone}</span>}
                    meta={`${formatDayLabel(r.date)} · ${fieldAuthorText(r)}`}
                    trailing={
                      <StatusPill
                        look={FIELD_REPORT_STATUS_LOOKS[r.status]}
                        size='sm'
                      />
                    }
                    onClick={() => onOpenReport(r)}
                  />
                </li>
              ))}
            </Box>
            {phaseTotal > latest.length && (
              <Button
                variant='subtle'
                className='self-start'
                rightSection={<IconArrowRight size={16} aria-hidden />}
                onClick={onShowAllReports}
                {...ENGINEER_BUTTON.inkText}
              >
                Shiko të gjitha ({phaseTotal})
              </Button>
            )}
          </Box>
        )}
      </EngineerSection>

      <ConfirmModal
        opened={closing}
        onClose={() => setClosing(false)}
        onConfirm={() => markDone()}
        title='Mbyll fazën'
        confirmLabel='Po, mbyll fazën'
        confirmColor={ENGINEER_BUTTON.ink.color}
        loading={updatePhase.isPending}
        message={`Faza ${fieldPhaseNumber(phase.phase)} · ${FIELD_PHASE_TITLES[phase.phase]} shënohet e kryer. Ekipi nuk raporton më për të. Nëse ndryshon mendje, shtyp «Zhbëj» te njoftimi.`}
      />
      <ConfirmModal
        opened={forcing}
        onClose={() => setForcing(false)}
        onConfirm={() => reason.trim() && markDone(true)}
        title='Disa nënfaza nuk janë shënuar'
        tone='warning'
        confirmLabel='Mbyll fazën'
        loading={updatePhase.isPending}
        message={
          <Box className='flex flex-col gap-3'>
            <Text className='text-base'>
              {subsDone} nga {phase.subphases.length} nënfaza janë shënuar.
              Shkruaj pse faza mbyllet gjithsesi.
            </Text>
            <Textarea
              aria-label='Arsyeja'
              placeholder='p.sh. Testi i tërheqjes u bë në fazën 1'
              autosize
              minRows={2}
              value={reason}
              onChange={(e) => setReason(e.currentTarget.value)}
            />
          </Box>
        }
      />
    </Box>
  );
};

export default PhaseDetail;
