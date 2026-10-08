import { Box, Button, Text } from '@mantine/core';
import { IconPhone } from '@tabler/icons-react';
import { Card, DetailRows } from '@/components/common';
import { ENGINEER_BUTTON, SITE_TYPE_LABELS } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { formatNumber, telHref } from '@/utils';

/** The client (one tap to call) and the system, in one card. */
const ProjectFacts = ({ project }: { project: IEngineerProject }) => (
  <Card padding='none' className='flex flex-col gap-4 p-4'>
    <Box>
      <Text className='text-lg font-semibold text-default'>
        {project.client}
      </Text>
      <Text className='text-base text-secondary'>{project.city}</Text>
    </Box>
    {project.phone && (
      <Button
        component='a'
        href={telHref(project.phone)}
        size='lg'
        variant='light'
        fullWidth
        leftSection={<IconPhone size={22} aria-hidden />}
        aria-label={`Telefono ${project.client}: ${project.phone}`}
        {...ENGINEER_BUTTON.inkText}
      >
        {project.phone}
      </Button>
    )}
    <DetailRows
      title='Sistemi'
      rows={[
        { label: 'Objekti', value: SITE_TYPE_LABELS[project.siteType] },
        {
          label: 'Fuqia',
          value:
            project.kwp === null
              ? 'pa llogaritur'
              : `${formatNumber(project.kwp, 2)} kWp`,
        },
      ]}
    />
  </Card>
);

export default ProjectFacts;
