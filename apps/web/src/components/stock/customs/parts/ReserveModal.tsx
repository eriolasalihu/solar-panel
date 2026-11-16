import {
  Box,
  Button,
  Modal,
  NumberInput,
  Select,
  TextInput,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { useReserve, type ProjectChoice } from '../hooks/useCustoms';
import { clampQuantity } from '../model/customsMath';
import { num } from '../model/customsText';
import type { CustomsProduct, IsoDay } from '../model/types';

interface ReserveModalProps {
  /** The product to reserve; null keeps the window closed. */
  product: CustomsProduct | null;
  free: number;
  projects: ProjectChoice[];
  today: IsoDay;
  onClose: () => void;
}

/** "Rezervo për projekt tjetër": holds free customs stock for a project. */
const ReserveModal = ({
  product,
  free,
  projects,
  today,
  onClose,
}: ReserveModalProps) => {
  const reserve = useReserve();
  const [projectId, setProjectId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(0);
  const [neededOn, setNeededOn] = useState('');
  const opened = product !== null;

  useEffect(() => {
    if (opened) {
      setProjectId(null);
      setQuantity(0);
      setNeededOn('');
    }
  }, [opened]);

  const project = projects.find((p) => String(p.id) === projectId);
  const valid = Boolean(project) && quantity > 0 && neededOn >= today;

  const submit = () => {
    if (!product || !project || !valid) {
      return;
    }
    reserve.mutate(
      {
        productId: product.id,
        project: { id: project.id, title: project.title, kind: project.kind },
        quantity,
        neededOn,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Rezervo për projekt'
      centered
    >
      <Box className='flex flex-col gap-3'>
        <Select
          label='Projekti'
          placeholder='Zgjidh projektin'
          searchable
          data={projects.map((p) => ({ value: String(p.id), label: p.title }))}
          value={projectId}
          onChange={setProjectId}
        />
        <NumberInput
          label='Sasia (copë)'
          description={`${num(free)} të lira në doganë`}
          min={0}
          max={free}
          allowDecimal={false}
          value={quantity}
          onChange={(v) => setQuantity(clampQuantity(Number(v), free))}
        />
        <TextInput
          type='date'
          label='Duhet në terren deri'
          min={today}
          value={neededOn}
          onChange={(e) => setNeededOn(e.currentTarget.value)}
        />
        <Box className='mt-2 flex justify-end gap-2'>
          <Button size='sm' variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            size='sm'
            disabled={!valid}
            loading={reserve.isPending}
            onClick={submit}
          >
            Rezervo
          </Button>
        </Box>
      </Box>
    </Modal>
  );
};

export default ReserveModal;
