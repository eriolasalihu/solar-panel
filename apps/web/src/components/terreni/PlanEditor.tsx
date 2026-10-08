import {
  ActionIcon,
  Box,
  Button,
  NumberInput,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconDeviceFloppy,
  IconPlus,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  useCreateFieldContractor,
  useFieldContractors,
  useFieldWorkers,
  useSaveFieldPlan,
} from '@/api/queries';
import { Card, PersonAvatar, SectionHeader } from '@/components/common';
import { ENGINEER_BUTTON } from '@/config';
import type { FieldLayoutBlock, FieldPlan, FieldWorkerRef } from '@/interfaces';
import { formatNumber, postsTotal } from '@/utils';

type PlanEditorProps = {
  projectId: number;
  plan: FieldPlan | null;
  /** The workers assigned to this project. */
  workers: FieldWorkerRef[];
};

const num = (v: string | number) => (typeof v === 'number' ? v : null);

const nextBlockName = (blocks: FieldLayoutBlock[]) =>
  String.fromCharCode(65 + (blocks.length % 26));

/** "576 shtylla · 24 rreshta · 1 344 panele" from the blocks. */
const Totals = ({ blocks }: { blocks: FieldLayoutBlock[] }) => {
  const rows = blocks.reduce((s, b) => s + (b.rows || 0), 0);
  const panels = blocks.reduce(
    (s, b) => s + (b.rows || 0) * (b.panelsPerRow ?? 0),
    0,
  );
  const items = [
    { label: 'Shtylla gjithsej', value: postsTotal(blocks) },
    { label: 'Rreshta gjithsej', value: rows },
    { label: 'Panele gjithsej', value: panels },
  ];
  return (
    <Box
      component='dl'
      className='grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-line ring-1 ring-line'
    >
      {items.map((i) => (
        <Box key={i.label} className='bg-surface-muted px-3 py-2'>
          <Text component='dt' className='text-[13px] text-secondary'>
            {i.label}
          </Text>
          <Text
            component='dd'
            className='text-lg font-bold tabular-nums text-default'
          >
            {formatNumber(i.value)}
          </Text>
        </Box>
      ))}
    </Box>
  );
};

/**
 * The project's field plan: the contractor and his workers, then the
 * blocks and rows as on the AutoCAD plan (tables per row, posts per table,
 * panels per row) with the totals they give: posts to order, rows,
 * panels. Saving sets the phase targets.
 */
const PlanEditor = ({ projectId, plan, workers }: PlanEditorProps) => {
  const { data: contractors = [] } = useFieldContractors();
  const { data: allWorkers = [] } = useFieldWorkers();
  const save = useSaveFieldPlan();
  const addContractor = useCreateFieldContractor();

  const [contractorId, setContractorId] = useState<number | null>(
    plan?.contractorId ?? null,
  );
  const [blocks, setBlocks] = useState<FieldLayoutBlock[]>(
    plan?.layout.blocks ?? [],
  );
  const [newContractor, setNewContractor] = useState<string | null>(null);

  const setBlock = (i: number, patch: Partial<FieldLayoutBlock>) =>
    setBlocks((prev) => prev.map((b, j) => (j === i ? { ...b, ...patch } : b)));

  const assignedIds = new Set(workers.map((w) => w.id));
  const free = allWorkers.filter((w) => w.active && !assignedIds.has(w.id));

  const assign = useSaveFieldPlan();
  const setAssigned = (worker: FieldWorkerRef, on: boolean) =>
    assign.mutate({
      projectId,
      workerIds: on
        ? [...workers.map((w) => w.id), worker.id]
        : workers.map((w) => w.id).filter((id) => id !== worker.id),
    });

  const valid = blocks.every((b) => b.name.trim() !== '' && b.rows > 0);

  return (
    <Box className='flex flex-col gap-6'>
      <Card className='flex flex-col gap-4'>
        <SectionHeader title='Kontraktori dhe punëtorët' order={3} size='sm' />
        {newContractor === null ? (
          <Box className='flex items-end gap-2'>
            <Select
              className='flex-1'
              label='Kontraktori'
              placeholder='Zgjidh kontraktorin'
              data={contractors.map((c) => ({
                value: String(c.id),
                label: c.name,
              }))}
              value={contractorId === null ? null : String(contractorId)}
              onChange={(v) => setContractorId(v ? Number(v) : null)}
              clearable
            />
            <Button
              variant='default'
              size='md'
              mih={42}
              onClick={() => setNewContractor('')}
              leftSection={<IconPlus size={18} aria-hidden />}
            >
              I ri
            </Button>
          </Box>
        ) : (
          <Box className='flex items-end gap-2'>
            <TextInput
              className='flex-1'
              label='Emri i kontraktorit'
              placeholder='p.sh. NdërTech Sh.p.k.'
              value={newContractor}
              onChange={(e) => setNewContractor(e.currentTarget.value)}
              data-autofocus
            />
            <Button
              size='md'
              disabled={!newContractor.trim()}
              loading={addContractor.isPending}
              onClick={() =>
                addContractor.mutate(
                  { name: newContractor.trim() },
                  {
                    onSuccess: (c) => {
                      setContractorId(c.id);
                      setNewContractor(null);
                    },
                  },
                )
              }
              {...ENGINEER_BUTTON.ink}
            >
              Shto
            </Button>
            <ActionIcon
              size={42}
              variant='subtle'
              color='neutral'
              aria-label='Anulo'
              onClick={() => setNewContractor(null)}
            >
              <IconX size={20} />
            </ActionIcon>
          </Box>
        )}

        <Box>
          <Text className='mb-2 text-base font-medium text-default'>
            Punëtorët që raportojnë
          </Text>
          {workers.length === 0 ? (
            <Text className='text-base text-secondary'>
              Asnjë punëtor nuk është caktuar ende.
            </Text>
          ) : (
            <Box component='ul' className='flex flex-col gap-2'>
              {workers.map((w) => (
                <Box
                  component='li'
                  key={w.id}
                  className='flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2 ring-1 ring-line'
                >
                  <PersonAvatar person={w} size={32} withTooltip={false} />
                  <Box className='min-w-0 flex-1'>
                    <Text className='truncate text-base font-semibold text-default'>
                      {w.fullName}
                    </Text>
                    <Text className='truncate text-sm text-secondary'>
                      {[w.contractor?.name, w.phone]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Box>
                  <ActionIcon
                    size={44}
                    variant='subtle'
                    color='neutral'
                    aria-label={`Hiq ${w.fullName} nga projekti`}
                    onClick={() => setAssigned(w, false)}
                  >
                    <IconX size={20} />
                  </ActionIcon>
                </Box>
              ))}
            </Box>
          )}
          {free.length > 0 && (
            <Select
              mt='sm'
              aria-label='Cakto punëtor'
              placeholder='+ Cakto punëtor në këtë projekt'
              data={free.map((w) => ({
                value: String(w.id),
                label: [w.fullName, w.contractor?.name]
                  .filter(Boolean)
                  .join(' · '),
              }))}
              value={null}
              onChange={(v) => {
                const w = free.find((x) => String(x.id) === v);
                if (w) setAssigned(w, true);
              }}
            />
          )}
        </Box>
      </Card>

      <Card className='flex flex-col gap-4'>
        <SectionHeader
          title='Blloqet dhe rreshtat'
          description='Si në planin AutoCAD: numrat e rreshtave përputhen me terrenin.'
          order={3}
          size='sm'
        />
        {blocks.map((b, i) => (
          <Box
            key={i}
            className='grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-3 ring-1 ring-line sm:grid-cols-[5rem_repeat(4,minmax(0,1fr))_auto] sm:items-end'
          >
            <TextInput
              label='Blloku'
              value={b.name}
              onChange={(e) =>
                setBlock(i, { name: e.currentTarget.value.toUpperCase() })
              }
              maxLength={4}
            />
            <NumberInput
              label='Rreshta'
              min={1}
              inputMode='numeric'
              value={b.rows || ''}
              onChange={(v) => setBlock(i, { rows: num(v) ?? 0 })}
            />
            <NumberInput
              label='Tavolina/rresht'
              min={0}
              inputMode='numeric'
              value={b.tablesPerRow ?? ''}
              onChange={(v) => setBlock(i, { tablesPerRow: num(v) })}
            />
            <NumberInput
              label='Shtylla/tavolinë'
              min={0}
              inputMode='numeric'
              value={b.postsPerTable ?? ''}
              onChange={(v) => setBlock(i, { postsPerTable: num(v) })}
            />
            <NumberInput
              label='Panele/rresht'
              min={0}
              inputMode='numeric'
              value={b.panelsPerRow ?? ''}
              onChange={(v) => setBlock(i, { panelsPerRow: num(v) })}
            />
            <ActionIcon
              size={42}
              variant='subtle'
              color='danger'
              className='self-end justify-self-end'
              aria-label={`Hiq bllokun ${b.name}`}
              onClick={() =>
                setBlocks((prev) => prev.filter((_, j) => j !== i))
              }
            >
              <IconTrash size={20} />
            </ActionIcon>
          </Box>
        ))}
        <Button
          variant='default'
          size='md'
          leftSection={<IconPlus size={18} aria-hidden />}
          onClick={() =>
            setBlocks((prev) => [
              ...prev,
              {
                name: nextBlockName(prev),
                rows: prev.at(-1)?.rows ?? 10,
                tablesPerRow: prev.at(-1)?.tablesPerRow ?? null,
                postsPerTable: prev.at(-1)?.postsPerTable ?? null,
                panelsPerRow: prev.at(-1)?.panelsPerRow ?? null,
              },
            ])
          }
        >
          Shto bllok
        </Button>
        {blocks.length > 0 && <Totals blocks={blocks} />}
        <Button
          size='lg'
          fullWidth
          leftSection={<IconDeviceFloppy size={20} aria-hidden />}
          disabled={!valid}
          loading={save.isPending}
          onClick={() =>
            save.mutate({ projectId, contractorId, layout: { blocks } })
          }
          {...ENGINEER_BUTTON.ink}
        >
          {plan ? 'Ruaj planin' : 'Krijo planin e terrenit'}
        </Button>
      </Card>
    </Box>
  );
};

export default PlanEditor;
