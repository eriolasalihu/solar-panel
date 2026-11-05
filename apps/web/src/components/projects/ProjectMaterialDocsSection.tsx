import { Box, Button, Text } from '@mantine/core';
import { IconHandFinger, IconMapPinCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { useProjectShipments } from '@/api/queries';
import { LoadState, Panel, StatusPill } from '@/components/common';
import { ReceiveShipmentModal } from '@/components/stock';
import {
  PROJECT_ACTIONS,
  PROJECT_LOAD_ERRORS,
  SHIPMENT_STATUS_LOOKS,
  STOCK_ACTIONS,
  type StatusLook,
} from '@/config';
import { useProjectActions, useProjectMaterial } from '@/hooks';
import { ShipmentStatus, type IShipment } from '@/interfaces';
import { formatQuantity } from '@/utils';

type MaterialLine = {
  key: string;
  name: string;
  quantity: string;
  from: string;
  look: StatusLook;
  /** Straight to the site and not yet confirmed: "Arriti në terren". */
  arriving?: IShipment;
};

/**
 * "Materiali i projektit" on Dokumentet in stage 3: one plain line per
 * product that went (or is going) to the project, with how much, where
 * from (the depot or straight to the site) and where it stands. The
 * whole project, not only the stage's days. Goods sent straight to the
 * site are confirmed here ("Arriti në terren", once per shipment).
 */
const ProjectMaterialDocsSection = () => {
  const { project, open } = useProjectActions();
  const material = useProjectMaterial(project.id);
  const shipments = useProjectShipments(project.id);
  const [arriving, setArriving] = useState<IShipment | null>(null);

  const lines: MaterialLine[] = [
    ...material.rows.map(({ request, look }) => ({
      key: `r${request.id}`,
      name: request.product.name,
      quantity: formatQuantity(request.quantity, request.product.unit),
      from: 'Nga depoja',
      look,
    })),
    ...(shipments.data ?? [])
      .filter((s) => s.status !== ShipmentStatus.CANCELLED)
      .flatMap((s) =>
        s.lines.map((line, i) => ({
          key: `s${s.id}-${i}`,
          name: line.product.name,
          quantity: formatQuantity(line.quantity, line.product.unit),
          from: 'Direkt në terren',
          look: SHIPMENT_STATUS_LOOKS[s.status],
          ...(i === 0 && s.canReceive && { arriving: s }),
        })),
      ),
  ];

  return (
    <Panel
      title='Materiali i projektit'
      compact
      action={
        <Button
          size='sm'
          leftSection={<IconHandFinger size={16} aria-hidden />}
          onClick={() => open({ kind: 'material' })}
        >
          {PROJECT_ACTIONS.material}
        </Button>
      }
      footer='Çfarë materiali shkoi në projekt dhe sa. Përditësohet vetë nga Stoku.'
    >
      <LoadState
        loading={material.loading || shipments.isLoading}
        error={
          material.failed || shipments.isError
            ? PROJECT_LOAD_ERRORS.material
            : null
        }
        empty={
          lines.length === 0 &&
          'Ende nuk ka material për këtë projekt. Shtypni «Kërko material».'
        }
      >
        <Box component='ul' className='divide-y divide-line'>
          {lines.map((line) => (
            <Box
              component='li'
              key={line.key}
              className='flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between'
            >
              <Box className='min-w-0'>
                <Text className='text-sm font-semibold text-default'>
                  {line.name}
                </Text>
                <Text className='text-xs text-secondary'>
                  {line.quantity} · {line.from}
                </Text>
              </Box>
              <Box className='flex flex-wrap items-center gap-2'>
                <StatusPill look={line.look} size='sm' />
                {line.arriving && (
                  <Button
                    size='xs'
                    color='success'
                    leftSection={<IconMapPinCheck size={14} aria-hidden />}
                    onClick={() => setArriving(line.arriving ?? null)}
                  >
                    {STOCK_ACTIONS.deliver}
                  </Button>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      </LoadState>
      <ReceiveShipmentModal
        shipment={arriving}
        onClose={() => setArriving(null)}
      />
    </Panel>
  );
};

export default ProjectMaterialDocsSection;
