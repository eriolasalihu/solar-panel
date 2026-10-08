import { Box, Button, Text } from '@mantine/core';
import { IconHandFinger } from '@tabler/icons-react';
import { Callout, LoadState, Panel, StatusPill } from '@/components/common';
import { MATERIAL_LOOKS, PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useProjectMaterial } from '@/hooks';
import { formatQuantity } from '@/utils';

/**
 * "Materiali nga stoku": what this project asked the warehouse for and
 * where each request stands; a red note when something is missing.
 */
const ProjectMaterialSection = () => {
  const { project, open } = useProjectActions();
  const { rows, missing, loading, failed } = useProjectMaterial(project.id);

  return (
    <Panel
      title='Materiali nga stoku'
      action={
        <Button
          size='md'
          fullWidth
          leftSection={<IconHandFinger size={20} aria-hidden />}
          onClick={() => open({ kind: 'material' })}
        >
          {PROJECT_ACTIONS.material}
        </Button>
      }
      footer='Kërkesat shkojnë te menaxheri i stokut për miratim.'
    >
      <LoadState
        loading={loading}
        error={failed ? PROJECT_LOAD_ERRORS.material : null}
        empty={
          rows.length === 0 &&
          'Ende nuk është kërkuar material për këtë projekt.'
        }
      >
        {missing.length > 0 && (
          <Callout tone='danger' role='alert' className='mb-4'>
            Mungon në stok:{' '}
            {missing.map((r) => r.request.product.name).join(', ')}. Pa to
            projekti nuk mund të vazhdojë.
          </Callout>
        )}
        <Box component='ul' className='divide-y divide-line'>
          {rows.map(({ request, look, missing: isMissing }) => (
            <Box
              component='li'
              key={request.id}
              className='flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between'
            >
              <Box className='min-w-0'>
                <Text className='text-base font-semibold text-default'>
                  {request.product.name}
                </Text>
                <Text className='text-base text-secondary'>
                  {formatQuantity(request.quantity, request.product.unit)}
                  {request.requestedBy &&
                    ` · kërkoi ${request.requestedBy.fullName}`}
                </Text>
              </Box>
              <Box className='flex flex-wrap gap-2'>
                <StatusPill look={look} />
                {isMissing && <StatusPill look={MATERIAL_LOOKS.missing} />}
              </Box>
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectMaterialSection;
