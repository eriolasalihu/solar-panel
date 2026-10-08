import {
  ActionIcon,
  Box,
  Button,
  Group,
  MultiSelect,
  Select,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconPlus, IconX } from '@tabler/icons-react';
import { format } from 'date-fns';
import { useEmployees, useProjects } from '@/api/queries';
import { Callout, Card, SectionLabel } from '@/components/common';
import { DealOutcome, type IMeetingDraft } from '@/interfaces';

/** The editable draft: everything can be fixed before it's saved. */
const MeetingDraftEditor = ({
  draft,
  onChange,
  onDiscard,
  onConfirm,
  saving,
}: {
  draft: IMeetingDraft;
  onChange: (draft: IMeetingDraft) => void;
  onDiscard: () => void;
  onConfirm: () => void;
  saving: boolean;
}) => {
  const { data: employees = [] } = useEmployees();
  const { data: deals = [] } = useProjects();
  const people = employees.map((e) => ({
    value: String(e.id),
    label: e.fullName,
  }));
  const set = <K extends keyof IMeetingDraft>(
    key: K,
    value: IMeetingDraft[K],
  ) => onChange({ ...draft, [key]: value });

  return (
    <Box className='flex flex-col gap-4'>
      <Callout tone='info'>
        Një procesverbal i propozuar nga shënimet e tua. Kontrolloje, ndrysho
        çfarë duhet, pastaj konfirmo. Asgjë nuk ruhet derisa ta bësh këtë.
      </Callout>
      <TextInput
        label='Titulli'
        value={draft.title}
        onChange={(e) => set('title', e.currentTarget.value)}
        error={!draft.title.trim() ? 'Titulli është i detyrueshëm' : undefined}
      />
      <Box className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
        <DateInput
          label='Data'
          valueFormat='D MMM YYYY'
          value={new Date(`${draft.heldAt}T12:00:00`)}
          onChange={(v) =>
            v && set('heldAt', format(new Date(v), 'yyyy-MM-dd'))
          }
        />
        <Select
          label='Projekti'
          placeholder='Pa projekt'
          searchable
          clearable
          data={deals
            .filter(
              (d) => d.outcome === DealOutcome.OPEN || d.id === draft.projectId,
            )
            .map((d) => ({ value: String(d.id), label: d.title }))}
          value={draft.projectId ? String(draft.projectId) : null}
          onChange={(v) => set('projectId', v ? Number(v) : null)}
        />
      </Box>
      <MultiSelect
        label='Pjesëmarrësit'
        placeholder='Zgjidh personat'
        data={people}
        value={draft.attendeeIds.map(String)}
        onChange={(v) => set('attendeeIds', v.map(Number))}
      />
      <Textarea
        label='Përmbledhja'
        autosize
        minRows={3}
        value={draft.summary}
        onChange={(e) => set('summary', e.currentTarget.value)}
      />

      <Box>
        <SectionLabel className='mb-1'>Vendimet</SectionLabel>
        <Box className='flex flex-col gap-2'>
          {draft.decisions.map((decision, i) => (
            <Group key={i} gap='xs' wrap='nowrap'>
              <TextInput
                className='flex-1'
                size='xs'
                value={decision}
                aria-label={`Vendimi ${i + 1}`}
                onChange={(e) =>
                  set(
                    'decisions',
                    draft.decisions.map((d, j) =>
                      j === i ? e.currentTarget.value : d,
                    ),
                  )
                }
              />
              <ActionIcon
                variant='subtle'
                color='neutral'
                aria-label='Hiq vendimin'
                onClick={() =>
                  set(
                    'decisions',
                    draft.decisions.filter((_, j) => j !== i),
                  )
                }
              >
                <IconX size={14} />
              </ActionIcon>
            </Group>
          ))}
          <Button
            size='compact-xs'
            variant='subtle'
            className='self-start'
            leftSection={<IconPlus size={12} />}
            onClick={() => set('decisions', [...draft.decisions, ''])}
          >
            Shto vendim
          </Button>
        </Box>
      </Box>

      <Box>
        <SectionLabel className='mb-1'>
          Hapat e veprimit (bëhen detyra)
        </SectionLabel>
        <Box className='flex flex-col gap-2'>
          {draft.tasks.map((task, i) => {
            const update = (patch: Partial<IMeetingDraft['tasks'][number]>) =>
              set(
                'tasks',
                draft.tasks.map((t, j) => (j === i ? { ...t, ...patch } : t)),
              );
            return (
              <Card
                key={i}
                muted
                padding='none'
                className='grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 p-2.5'
              >
                <TextInput
                  className='col-span-3'
                  size='xs'
                  aria-label={`Detyra ${i + 1}`}
                  value={task.title}
                  onChange={(e) => update({ title: e.currentTarget.value })}
                />
                <Select
                  size='xs'
                  placeholder='Kush'
                  clearable
                  aria-label='Përgjegjësi'
                  data={people}
                  value={task.assigneeId ? String(task.assigneeId) : null}
                  onChange={(v) => update({ assigneeId: v ? Number(v) : null })}
                />
                <DateInput
                  size='xs'
                  placeholder='Afati'
                  aria-label='Afati'
                  valueFormat='D MMM'
                  clearable
                  value={
                    task.dueDate ? new Date(`${task.dueDate}T12:00:00`) : null
                  }
                  onChange={(v) =>
                    update({
                      dueDate: v ? format(new Date(v), 'yyyy-MM-dd') : null,
                    })
                  }
                />
                <ActionIcon
                  variant='subtle'
                  color='neutral'
                  aria-label='Hiq detyrën'
                  className='self-center'
                  onClick={() =>
                    set(
                      'tasks',
                      draft.tasks.filter((_, j) => j !== i),
                    )
                  }
                >
                  <IconX size={14} />
                </ActionIcon>
              </Card>
            );
          })}
          <Button
            size='compact-xs'
            variant='subtle'
            className='self-start'
            leftSection={<IconPlus size={12} />}
            onClick={() =>
              set('tasks', [
                ...draft.tasks,
                { title: '', assigneeId: null, dueDate: null },
              ])
            }
          >
            Shto hap veprimi
          </Button>
        </Box>
      </Box>

      <Group justify='flex-end' gap='sm'>
        <Button variant='default' onClick={onDiscard}>
          Hidh poshtë
        </Button>
        <Button
          onClick={onConfirm}
          loading={saving}
          disabled={!draft.title.trim()}
        >
          Konfirmo dhe ruaj
        </Button>
      </Group>
    </Box>
  );
};

export default MeetingDraftEditor;
