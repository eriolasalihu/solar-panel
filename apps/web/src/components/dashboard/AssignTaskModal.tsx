import { Chip, Group, Select, Text, Textarea, TextInput } from '@mantine/core';
import { IconBriefcase } from '@tabler/icons-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useCreateTask, useProjects, useTaskAssignees } from '@/api/queries';
import {
  Callout,
  DayInput,
  FormModal,
  PersonAvatar,
} from '@/components/common';
import {
  useAway,
  useEmployeeProfileMe,
} from '@/features/employee-profile/queries';
import { DealOutcome } from '@/interfaces';
import { formatDate, formatDayLabel, toApiDate } from '@/utils';

type AssignTaskModalProps = {
  opened: boolean;
  onClose: () => void;
  /** Picked already, e.g. from a person's group. */
  assigneeId?: number | null;
  /** The project picked already (a project's own page). */
  projectId?: number | null;
};

// "(nuk është i detyrueshëm)" after a label, quieter than the label.
const OPTIONAL = (
  <span className='font-normal text-secondary'>(nuk është i detyrueshëm)</span>
);

// A person to pick: a pill with their initials, filled when chosen.
const CHIP_CLASSES = {
  label:
    '!inline-flex !h-[38px] items-center !rounded-full [&>span:last-child]:inline-flex [&>span:last-child]:items-center [&>span:last-child]:gap-2 !border !border-solid !border-control-line !bg-control !pl-1.5 !pr-3.5 text-[14.5px] font-semibold !leading-none text-default transition-colors hover:!bg-surface-muted data-[checked]:!border-primary data-[checked]:!bg-primary data-[checked]:!text-on-primary',
  iconWrapper: '!hidden',
};

/**
 * "Jep detyrë": the owners give a task to someone in the team — to whom,
 * what, a note, by when (today unless changed) and, if it belongs to one,
 * the project. It lands on that person's "Sot" and they get notified.
 */
const AssignTaskModal = ({
  opened,
  onClose,
  assigneeId: preset = null,
  projectId: presetProject = null,
}: AssignTaskModalProps) => {
  const { data: people = [] } = useTaskAssignees(opened);
  // Fetched only once the modal opens, like the people.
  const { data: projects = [] } = useProjects({}, opened);
  const labelId = useId();
  const errorId = useId();
  const create = useCreateTask();
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState<string | null>(toApiDate(new Date()));
  const [projectId, setProjectId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    if (!opened) return;
    setAssigneeId(preset ? String(preset) : null);
    setTitle('');
    setNotes('');
    setDueDate(toApiDate(new Date()));
    setProjectId(presetProject ? String(presetProject) : null);
    setTried(false);
  }, [opened, preset, presetProject]);

  const person = people.find((p) => String(p.id) === assigneeId);
  // Jep detyrë (profile spec 10): warn before a task lands on a day the
  // person is on approved leave. Only dates are known here, never the kind.
  const { on: profileOn } = useEmployeeProfileMe(opened);
  const { data: away = [] } = useAway(
    dueDate,
    dueDate ?? undefined,
    opened && profileOn && Boolean(assigneeId && dueDate),
  );
  const awayEntry = away.find((a) => String(a.employee.id) === assigneeId);
  const ready = assigneeId !== null && title.trim() !== '';
  const showPersonError = tried && assigneeId === null;

  const submit = () => {
    setTried(true);
    // A second click before the first answer must not give the task twice.
    if (!ready || sending.current) return;
    sending.current = true;
    create.mutate(
      {
        title: title.trim(),
        notes: notes.trim() || null,
        dueDate,
        assigneeId: Number(assigneeId),
        projectId: projectId ? Number(projectId) : null,
      },
      {
        onSuccess: onClose,
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  };

  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Jep detyrë'
      submitLabel='Jep detyrën'
      loading={create.isPending}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      summary={
        person && title.trim()
          ? person.hasLogin
            ? `${person.fullName} do ta shohë te «Sot»${dueDate ? `, me afat ${formatDayLabel(dueDate)}` : ''}, dhe do të njoftohet.`
            : `${person.fullName} nuk ka ende llogari: detyra ruhet te «Detyrat që keni dhënë» dhe do ta shohë kur t’i krijohet llogaria.`
          : undefined
      }
    >
      {/* The chips are one choice: a radio group named by "Kujt?", its
          error read out with it. */}
      <div>
        <Text id={labelId} className='mb-1.5 text-sm font-bold text-default'>
          Kujt?{' '}
          <span aria-hidden className='text-danger-fg'>
            *
          </span>
        </Text>
        <Chip.Group
          multiple={false}
          value={assigneeId ?? ''}
          onChange={(v) => setAssigneeId(v || null)}
        >
          <Group
            gap='xs'
            role='radiogroup'
            aria-labelledby={labelId}
            aria-required
            aria-invalid={showPersonError || undefined}
            aria-describedby={showPersonError ? errorId : undefined}
          >
            {people.map((p) => (
              <Chip
                key={p.id}
                value={String(p.id)}
                size='md'
                classNames={CHIP_CLASSES}
                title={
                  p.hasLogin
                    ? p.role
                    : `${p.role} · pa llogari: nuk njoftohet ende`
                }
              >
                <PersonAvatar person={p} size={26} round withTooltip={false} />
                {p.fullName}
                {!p.hasLogin && (
                  <span className='text-xs font-medium opacity-70'>
                    · pa llogari
                  </span>
                )}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
        {showPersonError && (
          <Text id={errorId} className='mt-1 text-xs text-danger-fg'>
            Zgjidhni personin.
          </Text>
        )}
      </div>
      <TextInput
        size='md'
        label='Çka duhet bërë?'
        withAsterisk
        placeholder='P.sh. Mate kabllon në Lipjan'
        maxLength={300}
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
        error={tried && !title.trim() ? 'Shkruani detyrën.' : undefined}
      />
      <Textarea
        size='md'
        label={<>Shënim {OPTIONAL}</>}
        autosize
        minRows={2}
        maxRows={6}
        value={notes}
        onChange={(e) => setNotes(e.currentTarget.value)}
      />
      <div className='grid gap-5 sm:grid-cols-2'>
        <DayInput
          label='Afati'
          clearable
          value={dueDate}
          onChange={setDueDate}
        />
        <Select
          size='md'
          label={<>Projekti {OPTIONAL}</>}
          leftSection={<IconBriefcase size={18} aria-hidden />}
          searchable
          clearable
          placeholder='Pa projekt'
          nothingFoundMessage='Nuk u gjet asnjë projekt'
          data={projects
            .filter((p) => p.outcome === DealOutcome.OPEN)
            .map((p) => ({ value: String(p.id), label: p.title }))}
          value={projectId}
          onChange={setProjectId}
        />
      </div>
      {awayEntry && person && dueDate && (
        <Callout
          tone='warning'
          role='status'
          title={`${person.fullName} është në pushim më ${formatDayLabel(dueDate)}`}
        >
          {awayEntry.untilFrom
            ? `Kthehet pas ${formatDate(awayEntry.untilFrom, 'd MMMM').toLowerCase()}. `
            : ''}
          Detyra mund të jepet, por zgjidhni një afat tjetër ose një person
          tjetër nëse nuk pret.
        </Callout>
      )}
    </FormModal>
  );
};

export default AssignTaskModal;
