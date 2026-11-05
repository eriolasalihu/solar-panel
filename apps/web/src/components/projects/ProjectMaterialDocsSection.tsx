import { Box, Button, Text } from '@mantine/core';
import { IconHandFinger } from '@tabler/icons-react';
import { LoadState, Panel, StatusPill } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useProjectMaterial } from '@/hooks';
import { formatQuantity } from '@/utils';

/**
 * "Materiali i projektit" on Dokumentet in stage 3: one plain line per
 * product requested from the depot for the project, with how much and
 * where it stands. The whole project, not only the stage's days.
 */
const ProjectMaterialDocsSection = () => {
  const { project, open } = useProjectActions();
  const material = useProjectMaterial(project.id);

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
        loading={material.loading}
        error={material.failed ? PROJECT_LOAD_ERRORS.material : null}
        empty={
          material.rows.length === 0 &&
          'Ende nuk ka material për këtë projekt. Shtypni «Kërko material».'
        }
      >
        <Box component='ul' className='divide-y divide-line'>
          {material.rows.map(({ request, look }) => (
            <Box
              component='li'
              key={request.id}
              className='flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between'
            >
              <Box className='min-w-0'>
                <Text className='text-sm font-semibold text-default'>
                  {request.product.name}
                </Text>
                <Text className='text-xs text-secondary'>
                  {formatQuantity(request.quantity, request.product.unit)}
                </Text>
              </Box>
              <StatusPill look={look} size='sm' />
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectMaterialDocsSection;
