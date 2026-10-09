import { Anchor, Box, Button, Text } from '@mantine/core';
import {
  IconBolt,
  IconBuildingFactory2,
  IconMapPin,
  IconPhone,
  IconSolarPanel,
  IconUser,
} from '@tabler/icons-react';
import {
  Card,
  DetailRows,
  InfoCard,
  InfoGrid,
  InfoSection,
} from '@/components/common';
import { ENGINEER_BUTTON, SITE_TYPE_LABELS } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { formatNumber, telHref } from '@/utils';

type ProjectFactsProps = {
  project: IEngineerProject;
  /**
   * The split view on a computer: an admin InfoCard (client and system
   * side by side, the phone a small link) instead of the phone's card.
   */
  compact?: boolean;
};

const kwpLabel = (kwp: number | null) =>
  kwp === null ? 'pa llogaritur' : `${formatNumber(kwp, 2)} kWp`;

/** The admin version: two InfoSections, as on the stock product panel. */
const FactsInfo = ({ project }: { project: IEngineerProject }) => (
  <InfoCard icon={IconSolarPanel} title='Klienti dhe sistemi'>
    <InfoGrid>
      <InfoSection
        title='Klienti'
        rows={[
          { label: 'Emri', value: project.client, icon: IconUser },
          { label: 'Qyteti', value: project.city, icon: IconMapPin },
          {
            label: 'Telefoni',
            icon: IconPhone,
            // A mouse doesn't need a big tap target: the number is the link.
            value: project.phone ? (
              <Anchor
                href={telHref(project.phone)}
                className='text-sm font-medium text-navy-fg'
                aria-label={`Telefono ${project.client}: ${project.phone}`}
              >
                {project.phone}
              </Anchor>
            ) : (
              <span className='text-secondary'>pa numër</span>
            ),
          },
        ]}
      />
      <InfoSection
        title='Sistemi'
        rows={[
          {
            label: 'Objekti',
            value: SITE_TYPE_LABELS[project.siteType],
            icon: IconBuildingFactory2,
          },
          { label: 'Fuqia', value: kwpLabel(project.kwp), icon: IconBolt },
        ]}
      />
    </InfoGrid>
  </InfoCard>
);

/** The client (one tap to call) and the system, in one card. */
const ProjectFacts = ({ project, compact = false }: ProjectFactsProps) =>
  compact ? (
    <FactsInfo project={project} />
  ) : (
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
          { label: 'Fuqia', value: kwpLabel(project.kwp) },
        ]}
      />
    </Card>
  );

export default ProjectFacts;
