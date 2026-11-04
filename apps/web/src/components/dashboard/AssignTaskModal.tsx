import { Chip, Group, Select, Text, Textarea, TextInput } from '@mantine/core';
import { useEffect, useId, useState } from 'react';
import { useCreateTask, useProjects, useTaskAssignees } from '@/api/queries';
import { DayInput, FormModal } from '@/components/common';
import { DealOutcome } from '@/interfaces';
import { formatDayLabel, toApiDate } from '@/utils';

type AssignTaskModalProps = {
  opened: boolean;
  onClose: () => void;
  /** Picked already, e.g. from a person's group. */
  assigneeId?: number | null;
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

  useEffect(() => {
    if (!opened) return;
    setAssigneeId(preset ? String(preset) : null);
    setTitle('');
    setNotes('');
    setDueDate(toApiDate(new Date()));
    setProjectId(null);
    setTried(false);
  }, [opened, preset]);

  const person = people.find((p) => String(p.id) === assigneeId);
  const ready = assigneeId !== null && title.trim() !== '';
  const showPersonError = tried && assigneeId === null;

  const submit = () => {
    setTried(true);
    if (!ready) return;
    create.mutate(
      {
        title: title.trim(),
        notes: notes.trim() || null,
        dueDate,
        assigneeId: Number(assigneeId),
        projectId: projectId ? Number(projectId) : null,
      },
      { onSuccess: onClose },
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
        <Text id={labelId} className='mb-1.5 text-sm font-medium text-default'>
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
                title={
                  p.hasLogin
                    ? p.role
                    : `${p.role} · pa llogari: nuk njoftohet ende`
                }
              >
                {p.fullName}
                {!p.hasLogin && (
                  <span className='ml-1 text-xs text-secondary'>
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
        label='Shënim (nuk është i detyrueshëm)'
        autosize
        minRows={2}
        maxRows={6}
        value={notes}
        onChange={(e) => setNotes(e.currentTarget.value)}
      />
      <DayInput label='Afati' clearable value={dueDate} onChange={setDueDate} />
      <Select
        size='md'
        label='Projekti (nuk është i detyrueshëm)'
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
    </FormModal>
  );
};

export default AssignTaskModal;
