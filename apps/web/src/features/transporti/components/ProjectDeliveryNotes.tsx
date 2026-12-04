import { Anchor, Box, Table, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel } from '@/components/common';
import { formatWeekdayDate } from '@/utils';
import { useProjectTransport, useTransportiMe } from '../queries';
import { documentPath, tripPath } from '../routes';
import { TRIP_LOOKS } from '../text';

/**
 * Projekti board: "Edhe 4 fletëdërgesa · shih të gjitha te Dokumentet".
 * Every delivery note of the project, in the project's Dokumentet.
 */
const ProjectDeliveryNotes = ({ projectId }: { projectId: number }) => {
  const { on } = useTransportiMe();
  const query = useProjectTransport(projectId, on);
  const trips = (query.data?.trips ?? []).filter(
    (t) => t.status !== 'PLANIFIKUAR' || t.kind === 'KTHIM',
  );
  if (!on || !trips.length) return null;
  return (
    <Panel
      title='Fletëdërgesat e transportit'
      description='Një për çdo transport: nënshkrimi i shoferit dhe i pranuesit.'
      compact
    >
      <Table.ScrollContainer minWidth={480}>
        <Table verticalSpacing='xs'>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Fletëdërgesa</Table.Th>
              <Table.Th>Transporti</Table.Th>
              <Table.Th>Dita</Table.Th>
              <Table.Th>Gjendja</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {trips.map((t) => (
              <Table.Tr key={t.id}>
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={documentPath(t.id, 'fletedergesa')}
                    className='text-sm font-semibold'
                  >
                    {t.deliveryNote}
                  </Anchor>
                </Table.Td>
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={tripPath(t.id)}
                    className='text-sm'
                  >
                    {t.number}
                  </Anchor>
                </Table.Td>
                <Table.Td>
                  <Text className='text-sm'>{formatWeekdayDate(t.day)}</Text>
                </Table.Td>
                <Table.Td>
                  <Text className='text-sm text-secondary'>
                    {TRIP_LOOKS[t.status].label}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Box />
    </Panel>
  );
};

export default ProjectDeliveryNotes;
