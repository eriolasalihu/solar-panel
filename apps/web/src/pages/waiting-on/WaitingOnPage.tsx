import { Box, Button, Group, Skeleton, Switch, Text } from '@mantine/core';
import { IconCircleCheck, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useDeleteDependency,
  useDependencies,
  useUpdateDependency,
} from '@/api/queries';
import {
  Callout,
  Card,
  ConfirmModal,
  DpPageHeader,
  EmptyState,
} from '@/components/common';
import {
  DependencyFormModal,
  FollowUpPanel,
  WaitingTable,
} from '@/components/work';
import { LONG_WAIT_DAYS } from '@/config';
import type { DependencyFormState, IDependency } from '@/interfaces';
import { projectPath } from '@/routes/paths';

const WaitingOnPage = () => {
  const [showResolved, setShowResolved] = useState(false);
  const {
    data: items = [],
    isLoading,
    isError,
  } = useDependencies(showResolved ? undefined : true);
  const updateDependency = useUpdateDependency();
  const deleteDependency = useDeleteDependency();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<DependencyFormState>({ opened: false });
  const [deleting, setDeleting] = useState<IDependency>();
  const navigate = useNavigate();

  const open = items.filter((i) => !i.resolvedAt);
  const selected = items.find((i) => i.id === selectedId) ?? open[0] ?? null;
  // Bars are relative to the longest wait, but never shorter than a "long" one.
  const maxDays = Math.max(LONG_WAIT_DAYS, ...open.map((i) => i.daysWaiting));

  return (
    <>
      <DpPageHeader
        title='Kush po pret kë'
        description='Çdo pritje e hapur, brenda dhe jashtë kompanisë. Pritja më e gjatë është në krye.'
        action={
          <Group gap='md'>
            <Box className='text-right'>
              <Text className='text-2xl font-semibold leading-none text-default'>
                {isLoading ? '–' : open.length}
              </Text>
              <Text className='text-xs text-secondary'>pritje të hapura</Text>
            </Box>
            <Button
              leftSection={<IconPlus size={18} />}
              onClick={() => setForm({ opened: true })}
            >
              Shto
            </Button>
          </Group>
        }
      />

      <Group mt='md' justify='flex-end'>
        <Switch
          label='Shfaq të zgjidhurat'
          checked={showResolved}
          onChange={(e) => setShowResolved(e.currentTarget.checked)}
        />
      </Group>

      {isError && (
        <Callout tone='danger' role='alert' className='mt-4'>
          Pritjet nuk u ngarkuan. A po punon nestjs-api?
        </Callout>
      )}

      <Box className='mt-3 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]'>
        {items.length === 0 && !isLoading ? (
          <EmptyState icon={IconCircleCheck} className='min-w-0'>
            Askush nuk po pret për asgjë. Shto një pritje kur një projekt
            bllokohet.
          </EmptyState>
        ) : (
          <Card padding='none' className='min-w-0 overflow-hidden'>
            {isLoading ? (
              <Skeleton height={200} />
            ) : (
              <WaitingTable
                items={items}
                selectedId={selected?.id}
                maxDays={maxDays}
                onSelect={(item) => setSelectedId(item.id)}
                onOpenDeal={(id) => void navigate(projectPath(id))}
                onResolve={(item, resolved) =>
                  updateDependency.mutate({
                    id: item.id,
                    payload: { resolved },
                  })
                }
                onEdit={(dependency) => setForm({ opened: true, dependency })}
                onDelete={setDeleting}
              />
            )}
          </Card>
        )}

        <Box className='min-w-0'>
          <Card className='xl:sticky xl:top-[90px]'>
            {selected ? (
              <FollowUpPanel key={selected.id} dependency={selected} />
            ) : (
              <Text className='text-sm text-secondary'>
                Zgjidh një pritje për të përgatitur një rikujtim.
              </Text>
            )}
          </Card>
        </Box>
      </Box>

      <DependencyFormModal
        opened={form.opened}
        dependency={form.dependency}
        onClose={() => setForm({ opened: false })}
      />
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi pritjen'
        confirmLabel='Fshi'
        message={`Të fshihet "${deleting?.waitingFor}"? Nëse është kryer, më mirë shënoje si të zgjidhur që të ruhet historiku.`}
        loading={deleteDependency.isPending}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          deleteDependency.mutate(deleting.id, {
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </>
  );
};

export default WaitingOnPage;
