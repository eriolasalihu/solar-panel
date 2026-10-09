import { Accordion, Box, Button, Text, Textarea } from '@mantine/core';
import {
  IconAlertTriangleFilled,
  IconCircleCheck,
  IconPlayerPlay,
  IconPlus,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useUpdateFieldCheck,
  useUpdateFieldPhase,
  useUpdateFieldSubphase,
} from '@/api/queries';
import {
  Callout,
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
import { fieldZoneText, formatDayLabel } from '@/utils';
import PhaseProgressCard from './PhaseProgressCard';
import TickList, { type TickItem } from './TickList';

type PhaseDetailProps = {
  projectId: number;
  phase: FieldPhaseDetail;
  /** The project's recent reports; this phase's are shown. */
  reports: FieldReport[];
  onOpenReport: (report: FieldReport) => void;
  onReport: () => void;
};

/**
 * One phase of a project in the field: its sketch and title, what it is
 * for (folded), the progress and forecast, start / done, the sub-phases
 * to tick, Rroni's checks, the phase's reports and the risks.
 */
const PhaseDetail = ({
  projectId,
  phase,
  reports,
  onOpenReport,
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
  const phaseReports = reports.filter((r) => r.phase === phase.phase);
  const isDone = phase.status === FieldPhaseStatus.DONE;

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

      <PhaseProgressCard phase={phase} />

      {!isDone && (
        <Box className='flex flex-col gap-2'>
          {phase.status === FieldPhaseStatus.NOT_STARTED && (
            <Button
              size='lg'
              fullWidth
              variant='default'
              leftSection={<IconPlayerPlay size={20} aria-hidden />}
              loading={updatePhase.isPending && !updatePhase.variables?.done}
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
            size='lg'
            fullWidth
            leftSection={<IconCircleCheck size={22} aria-hidden />}
            disabled={!allChecks}
            loading={
              updatePhase.isPending && Boolean(updatePhase.variables?.done)
            }
            onClick={() => (allSubs ? setClosing(true) : setForcing(true))}
            aria-describedby={allChecks ? undefined : `checks-${phase.phase}`}
            {...ENGINEER_BUTTON.ink}
          >
            {FIELD_TEXT.markPhaseDone}
          </Button>
          {!allChecks && (
            <Text
              id={`checks-${phase.phase}`}
              className='text-center text-sm text-secondary'
            >
              Kontrollet e Rronit: {checksDone} nga {phase.checks.length}. Shëno
              të gjitha që ta mbyllësh fazën.
            </Text>
          )}
          <Button
            size='lg'
            fullWidth
            variant='subtle'
            leftSection={<IconPlus size={20} aria-hidden />}
            onClick={onReport}
            {...ENGINEER_BUTTON.inkText}
          >
            Raporto për këtë fazë
          </Button>
        </Box>
      )}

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
        title={`Kontrolli i Rronit (${checksDone} nga ${phase.checks.length})`}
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

      <EngineerSection title='Raportet e fazës'>
        {phaseReports.length === 0 ? (
          <EmptyState>{FIELD_TEXT.noReportsYet}</EmptyState>
        ) : (
          <Box component='ul' className='flex flex-col gap-2'>
            {phaseReports.map((r) => (
              <li key={r.id}>
                <ListRow
                  title={<span className='line-clamp-2'>{r.workDone}</span>}
                  meta={[formatDayLabel(r.date), fieldZoneText(r.zone)]
                    .filter(Boolean)
                    .join(' · ')}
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
        )}
      </EngineerSection>

      {template?.risks && (
        <Callout tone='warning' title='Rreziqet' className='mt-4'>
          {template.risks}
        </Callout>
      )}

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
