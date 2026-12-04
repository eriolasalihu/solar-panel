import { Box, Button, Table, Text } from '@mantine/core';
import { IconPrinter, IconShare } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { LoadState } from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { formatQuantity, formatWeekdayDate } from '@/utils';
import { useTrip, useTransportiMe } from '../queries';
import { tripPath } from '../routes';
import { formatEuro, formatWeight } from '../shared/transporti-load';
import {
  HANDLING_LINES,
  KIND_LABEL,
  routeWords,
  TRUCK_ACCESS,
  UNLOADING,
  windowText,
} from '../text';

const Row = ({ label, value }: { label: string; value: string }) => (
  <Box className='flex gap-3 border-b border-line py-1.5 text-sm'>
    <span className='w-44 shrink-0 text-secondary'>{label}</span>
    <span className='text-default'>{value}</span>
  </Box>
);

const SignatureBox = ({
  label,
  name,
  image,
}: {
  label: string;
  name: string | null;
  image: string | null;
}) => (
  <Box className='flex flex-col gap-1'>
    <Box className='flex h-24 items-end justify-center border-b border-line'>
      {image && <img src={image} alt={label} className='max-h-20' />}
    </Box>
    <Text className='text-xs text-secondary'>
      {label}
      {name ? ` · ${name}` : ''}
    </Text>
  </Box>
);

/**
 * The papers of a trip, ready to print or send (blueprint §6 «The paper»):
 * the fletëdërgesa that travels with the goods, and the order to the
 * carrier (vehicle, day, window, crane, agreed price). A4, black on white.
 */
const TripDocumentPage = () => {
  const params = useParams();
  const id = Number(params.id);
  const doc = params.doc === 'porosia' ? 'porosia' : 'fletedergesa';
  const { me } = useTransportiMe();
  const notify = useNotification();
  const query = useTrip(Number.isInteger(id) && id > 0 ? id : null);
  const trip = query.data;
  const order = doc === 'porosia';

  const share = () => {
    if (!trip) return;
    const text = `${order ? 'Porosia' : 'Fletëdërgesa'} ${trip.deliveryNote} · ${trip.number}: ${window.location.href}`;
    if (navigator.share) {
      void navigator.share({ title: trip.number, text }).catch(() => null);
    } else {
      void navigator.clipboard
        .writeText(text)
        .then(() => notify.success('Linku u kopjua.'));
    }
  };

  return (
    <Box className='mx-auto flex max-w-3xl flex-col gap-4'>
      <LoadState
        loading={query.isLoading}
        error={
          !me.enabled && !query.isLoading
            ? 'Transporti nuk është aktiv.'
            : query.isError
              ? 'Transporti nuk u gjet.'
              : order && trip && !trip.can.seeCost
                ? 'Porosia me çmimin shihet nga planifikuesi dhe financa.'
                : null
        }
        empty={null}
      >
        {trip && (
          <>
            <Box className='flex flex-wrap gap-2 print:hidden'>
              <Button component={Link} to={tripPath(trip.id)} variant='default'>
                Te transporti
              </Button>
              <Button
                leftSection={<IconPrinter size={16} />}
                onClick={() => window.print()}
              >
                Printo / ruaj PDF
              </Button>
              <Button
                variant='light'
                leftSection={<IconShare size={16} />}
                onClick={share}
              >
                Dërgo
              </Button>
            </Box>

            <Box className='flex flex-col gap-4 rounded-lg border border-line bg-surface p-8 print:border-0 print:p-0'>
              <Box className='flex items-start justify-between gap-4'>
                <Box>
                  <Text className='text-xs uppercase tracking-wide text-secondary'>
                    ACE Solar Energy
                  </Text>
                  <Text className='text-2xl font-bold text-default'>
                    {order ? 'Porosi transporti' : 'Fletëdërgesë'}
                  </Text>
                  <Text className='text-sm text-secondary'>
                    {KIND_LABEL[trip.kind]}
                  </Text>
                </Box>
                <Box className='text-right'>
                  <Text className='text-lg font-semibold'>
                    {trip.deliveryNote}
                  </Text>
                  <Text className='text-sm text-secondary'>{trip.number}</Text>
                </Box>
              </Box>

              <Box>
                <Row label='Nga' value={routeWords(trip).from} />
                <Row label='Te' value={routeWords(trip).to} />
                <Row
                  label='Dita'
                  value={`${formatWeekdayDate(trip.day)}${trip.loadAt ? ` · ngarkimi ${trip.loadAt}` : ''}`}
                />
                <Row label='Shkarkimi' value={windowText(trip)} />
                {trip.craneFrom && trip.craneTo && (
                  <Row
                    label='Vinçi në objekt'
                    value={`${trip.craneFrom}–${trip.craneTo}`}
                  />
                )}
                {trip.site && (
                  <>
                    <Row
                      label='Hyrja'
                      value={TRUCK_ACCESS[trip.site.truckAccess]}
                    />
                    <Row
                      label='Shkarkimi me'
                      value={UNLOADING[trip.site.unloading]}
                    />
                    <Row
                      label='Marrësi'
                      value={[trip.site.receiver, trip.site.backupReceiver]
                        .filter(Boolean)
                        .map(
                          (p) =>
                            `${p!.fullName}${p!.phone ? `, ${p!.phone}` : ''}`,
                        )
                        .join(' / ')}
                    />
                  </>
                )}
                <Row
                  label='Automjeti'
                  value={`${trip.carrier ? `${trip.carrier} · ` : ''}${trip.vehicle}`}
                />
                <Row
                  label='Shoferi, targa'
                  value={`${trip.driverName ?? '________________'} · ${trip.plate ?? '__________'}`}
                />
                {trip.customsRelease && (
                  <Row
                    label='Zhdoganimi / DUD'
                    value={`${trip.customsRelease.number}${trip.customsRelease.dud ? ` · DUD ${trip.customsRelease.dud}` : ''}`}
                  />
                )}
                <Row
                  label='Ngarkesa'
                  value={`${trip.load.pallets} paleta · ${formatWeight(trip.load.kg)}`}
                />
                {order && (
                  <Row
                    label='Çmimi i dakorduar'
                    value={
                      trip.priceCents !== null
                        ? `${formatEuro(trip.priceCents)} pa TVSH`
                        : '—'
                    }
                  />
                )}
              </Box>

              <Table withTableBorder>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Produkti</Table.Th>
                    <Table.Th className='text-right'>Paleta</Table.Th>
                    <Table.Th className='text-right'>Sasia</Table.Th>
                    {!order && (
                      <Table.Th className='text-right'>Pranuar</Table.Th>
                    )}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {trip.lines.map((l) => (
                    <Table.Tr key={l.id}>
                      <Table.Td>
                        {l.product.name}
                        <Text className='text-xs text-secondary'>
                          {l.product.sku}
                        </Text>
                      </Table.Td>
                      <Table.Td className='text-right'>
                        {l.pallets ?? '—'}
                      </Table.Td>
                      <Table.Td className='text-right'>
                        {formatQuantity(l.loaded ?? l.quantity, l.product.unit)}
                      </Table.Td>
                      {!order && (
                        <Table.Td className='text-right'>
                          {l.received ?? ''}
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>

              <Box>
                <Text className='text-sm font-semibold'>
                  Si trajtohet malli
                </Text>
                <Box component='ul' className='ml-4 list-disc text-sm'>
                  {(trip.lines.some((l) => l.product.handling?.length)
                    ? [
                        ...new Set(
                          trip.lines.flatMap((l) => l.product.handling ?? []),
                        ),
                      ]
                    : HANDLING_LINES
                  ).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </Box>
              </Box>

              {!order && (
                <>
                  <Text className='text-sm'>
                    <strong>Vërejtje:</strong>{' '}
                    {trip.receiptNote ??
                      '_______________________________________________'}
                  </Text>
                  <Box className='grid grid-cols-2 gap-8 pt-4'>
                    <SignatureBox
                      label='Shoferi'
                      name={trip.driverName}
                      image={trip.driverSignatureImage}
                    />
                    <SignatureBox
                      label='Marrësi'
                      name={trip.receivedBy?.fullName ?? null}
                      image={trip.receiverSignatureImage}
                    />
                  </Box>
                </>
              )}
              {order && (
                <Text className='text-sm text-secondary'>
                  Dëmtimi gjatë transportit shkruhet te fletëdërgesa para
                  nënshkrimit dhe fotografohet; ACE e paraqet si ankesë. Shtesat
                  (pritje, orë vinçi) pranohen vetëm me arsye të shkruar.
                </Text>
              )}
            </Box>
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default TripDocumentPage;
