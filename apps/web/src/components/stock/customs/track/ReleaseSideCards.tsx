import { Box, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Card, TagPill } from '@/components/common';
import type { Tone } from '@/config';
import {
  customsSum,
  hasLeftCustoms,
  kwpOf,
  quantitiesOf,
} from '../model/customsMath';
import {
  dayMonth,
  daysLeftText,
  destinationText,
  eur,
  kwp,
  num,
  percent,
  pieces,
} from '../model/customsText';
import type {
  CustomsProduct,
  CustomsRelease,
  CustomsState,
  DocumentState,
  IsoDay,
} from '../model/types';
import SumLines from '../form/SumLines';

interface ReleaseSideCardsProps {
  release: CustomsRelease;
  product: CustomsProduct;
  state: CustomsState;
  today: IsoDay;
  seesAmounts: boolean;
}

interface SideCardProps {
  title: string;
  children: ReactNode;
}

interface RowProps {
  label: string;
  children: ReactNode;
}

const SideCard = ({ title, children }: SideCardProps) => (
  <Card padding='none' component='section' className='p-5'>
    <Title order={2} className='mb-2 text-title text-default'>
      {title}
    </Title>
    {children}
  </Card>
);

const Row = ({ label, children }: RowProps) => (
  <Box className='flex items-baseline justify-between gap-3 py-1'>
    <Text className='shrink-0 text-sub text-secondary'>{label}</Text>
    <Text
      component='div'
      className='text-right text-sub font-bold text-default'
    >
      {children}
    </Text>
  </Box>
);

const DOCUMENT_CHIP: Record<DocumentState, { label: string; tone: Tone }> = {
  uploaded: { label: 'Ngarkuar', tone: 'success' },
  missing: { label: 'Mungon', tone: 'danger' },
  expected: { label: 'Pritet', tone: 'warning' },
};

/** Beside the steps: the delivery, the customs sum, the documents, and
 *  what changes when the goods are received. */
const ReleaseSideCards = ({
  release,
  product,
  state,
  today,
  seesAmounts,
}: ReleaseSideCardsProps) => {
  const settings = state.settings[product.id];
  const sum = settings ? customsSum(release.quantity, settings) : null;
  const onSite = release.destination === 'site';
  const receiver = onSite ? (release.receiver ?? 'Pranuesi') : 'Besi';
  const shipmentNumbers = release.takenFrom.map((t) => t.shipment);
  const sources = state.shipments.filter((s) =>
    shipmentNumbers.includes(s.number),
  );
  // One shipment: its documents by name; several: each with its number.
  const documents = sources.flatMap((s) =>
    s.documents.map((document) => ({
      ...document,
      key: `${s.number}-${document.name}`,
      label:
        (document.name === 'Fatura' ? 'Fatura e furnitorit' : document.name) +
        (sources.length > 1 ? ` · ${s.number}` : ''),
    })),
  );
  const inCustoms = quantitiesOf(product.id, state).inCustoms;
  const left = hasLeftCustoms(release);
  const before = left ? inCustoms + release.quantity : inCustoms;

  return (
    <Box className='flex flex-col gap-4'>
      <SideCard title='Dërgesa'>
        <Row label='Sasia'>
          {pieces(release.quantity)}
          {product.watts !== null &&
            ` · ${kwp(kwpOf(release.quantity, product.watts))}`}
        </Row>
        <Row label='Merret nga'>
          <span className='font-mono'>{shipmentNumbers.join(', ') || '—'}</span>
        </Row>
        <Row label='Shkon te'>
          {onSite
            ? `${release.project?.title ?? 'Projekt'} · terren`
            : destinationText(release)}
        </Row>
        <Row label='E pranon'>{receiver}</Row>
        {release.neededOn && (
          <Row label='Afati'>
            {dayMonth(release.neededOn)}
            {release.status === 'open' &&
              ` · ${daysLeftText(release.neededOn, today)}`}
          </Row>
        )}
      </SideCard>

      {seesAmounts && sum && settings && (
        <SideCard title='Dogana'>
          <SumLines
            lines={[
              { label: 'Vlera doganore', value: eur(sum.value) },
              {
                label: `Taksa doganore · ${percent(settings.dutyRate)}`,
                value: eur(sum.duty),
              },
              {
                label: `TVSH · ${percent(settings.vatRate)}`,
                value: eur(sum.vat),
              },
            ]}
            total={{ label: 'Gjithsej', value: eur(sum.toPay) }}
          />
          <Text className='mt-2 text-caption text-secondary'>
            Çmim dhe norma shembull.
          </Text>
        </SideCard>
      )}

      <SideCard title='Dokumentet'>
        {documents.map((document) => (
          <Row key={document.key} label={document.label}>
            <TagPill {...DOCUMENT_CHIP[document.state]} />
          </Row>
        ))}
        <Row label='DUD'>
          <TagPill
            label={release.dudNumber ? 'Ngarkuar' : 'Pas pagesës'}
            tone={release.dudNumber ? 'success' : 'neutral'}
          />
        </Row>
        <Row label='Fletëdërgesa'>
          <TagPill
            label={release.transport ? 'Krijuar' : 'Krijohet vetë'}
            tone={release.transport ? 'success' : 'neutral'}
          />
        </Row>
      </SideCard>

      {release.status === 'open' && (
        <Box
          component='section'
          className='rounded-card bg-navy p-5 text-on-navy shadow-card'
        >
          <Title order={2} className='mb-2 text-title text-white'>
            Kur {receiver} e pranon
          </Title>
          {[
            {
              label: `Stoku doganor · ${product.sku}`,
              value: `${num(before)} → ${num(before - release.quantity)}`,
            },
            onSite
              ? {
                  label: `${release.project?.title ?? 'Projekti'} · Materiali`,
                  value: `+ ${pieces(release.quantity)}`,
                }
              : {
                  label: `Stoku normal · ${destinationText(release)}`,
                  value: `+ ${pieces(release.quantity)}`,
                },
            {
              label: onSite ? 'Kostoja e projektit' : 'Kostoja e stokut',
              value: '+ dogana + transporti',
            },
          ].map((line) => (
            <Box
              key={line.label}
              className='flex items-baseline justify-between gap-3 py-1'
            >
              <Text className='text-sub text-on-navy'>{line.label}</Text>
              <Text className='text-right text-sub font-bold text-white'>
                {line.value}
              </Text>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default ReleaseSideCards;
