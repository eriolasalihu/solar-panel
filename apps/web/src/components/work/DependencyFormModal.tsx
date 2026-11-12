import {
  Button,
  Modal,
  SegmentedControl,
  Select,
  SimpleGrid,
  Text,
  TextInput,
} from '@mantine/core';
import { SheetFooter } from '@/components/common';
import { DateInput } from '@mantine/dates';
import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import {
  useCreateDependency,
  useEmployees,
  useProjects,
  useUpdateDependency,
} from '@/api/queries';
import { useIsMobile } from '@/hooks';
import { DealOutcome, DependencyType, type IDependency } from '@/interfaces';

type DependencyFormModalProps = {
  opened: boolean;
  dependency?: IDependency;
  /** Prefill the project (e.g. opened from its profile). */
  projectId?: number;
  onClose: () => void;
};

// "We are waiting on X for Y" — add or edit.
const DependencyFormModal = ({
  opened,
  dependency,
  projectId,
  onClose,
}: DependencyFormModalProps) => {
  const isMobile = useIsMobile();
  const { data: employees = [] } = useEmployees(opened);
  const { data: deals = [] } = useProjects({}, opened);
  const createDependency = useCreateDependency();
  const updateDependency = useUpdateDependency();

  const [waitingFor, setWaitingFor] = useState('');
  const [detail, setDetail] = useState('');
  const [type, setType] = useState<DependencyType>(DependencyType.EXTERNAL);
  const [dealId, setDealId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [since, setSince] = useState<Date | null>(new Date());
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!opened) return;
    setWaitingFor(dependency?.waitingFor ?? '');
    setDetail(dependency?.detail ?? '');
    setType(dependency?.type ?? DependencyType.EXTERNAL);
    setDealId(
      dependency?.projectId
        ? String(dependency.projectId)
        : projectId
          ? String(projectId)
          : null,
    );
    setOwnerId(dependency?.ownerId ? String(dependency.ownerId) : null);
    setSince(dependency ? new Date(dependency.since) : new Date());
    setError(undefined);
  }, [opened, dependency, projectId]);

  const submit = () => {
    if (!waitingFor.trim()) {
      setError('Kë po pret?');
      return;
    }
    const payload = {
      waitingFor: waitingFor.trim(),
      detail: detail.trim() || null,
      type,
      since: since ? format(since, 'yyyy-MM-dd') : undefined,
      projectId: dealId ? Number(dealId) : null,
      ownerId: ownerId ? Number(ownerId) : null,
    };
    if (dependency) {
      updateDependency.mutate(
        { id: dependency.id, payload },
        { onSuccess: onClose },
      );
    } else {
      createDependency.mutate(payload, { onSuccess: onClose });
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={dependency ? 'Ndrysho pritjen' : 'Për çfarë po pret?'}
      centered
      size='lg'
      fullScreen={isMobile}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <SegmentedControl
          fullWidth
          mb='md'
          value={type}
          onChange={(v) => setType(v as DependencyType)}
          data={[
            { value: DependencyType.EXTERNAL, label: 'Dikush jashtë' },
            { value: DependencyType.INTERNAL, label: 'Dikush nga ekipi' },
          ]}
        />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label='Duke pritur për'
            withAsterisk
            placeholder={
              type === DependencyType.EXTERNAL
                ? 'p.sh. Operatori i rrjetit'
                : 'p.sh. Besi'
            }
            value={waitingFor}
            onChange={(e) => setWaitingFor(e.currentTarget.value)}
            error={error}
          />
          <TextInput
            label='Për çfarë'
            placeholder='p.sh. miratimi i kyçjes'
            value={detail}
            onChange={(e) => setDetail(e.currentTarget.value)}
          />
          <Select
            label='Projekti'
            placeholder='Cilin projekt e bllokon?'
            searchable
            clearable
            data={deals
              .filter(
                (d) =>
                  d.outcome === DealOutcome.OPEN || String(d.id) === dealId,
              )
              .map((d) => ({ value: String(d.id), label: d.title }))}
            value={dealId}
            onChange={setDealId}
          />
          <Select
            label='Përgjegjësi ynë'
            placeholder='Kush e ndjek?'
            clearable
            data={employees.map((e) => ({
              value: String(e.id),
              label: e.fullName,
            }))}
            value={ownerId}
            onChange={setOwnerId}
          />
          <DateInput
            label='Në pritje që nga'
            valueFormat='D MMM YYYY'
            maxDate={new Date()}
            value={since}
            onChange={(v) => setSince(v ? new Date(v) : null)}
          />
        </SimpleGrid>
        <Text className='mt-3 text-xs text-secondary'>
          Qëndron në listën Në pritje, pritja më e gjatë në krye, derisa ta
          shënosh si të zgjidhur.
        </Text>
        <SheetFooter>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            type='submit'
            loading={createDependency.isPending || updateDependency.isPending}
          >
            {dependency ? 'Ruaj' : 'Shto'}
          </Button>
        </SheetFooter>
      </form>
    </Modal>
  );
};

export default DependencyFormModal;
