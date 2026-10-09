import { Box, Button, Text } from '@mantine/core';
import {
  IconAlertOctagon,
  IconGavel,
  IconHandFinger,
  IconPackageImport,
  IconTruckDelivery,
  type Icon,
} from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { ReactNode } from 'react';
import {
  OWN_REQUEST_PHRASES,
  STOCK_ACTIONS,
  STOCK_REQUEST_STATUS_LOOKS,
  STOCK_STATUS_HINTS,
  STOCK_STATUS_LOOKS,
  STOCK_TERMS,
  type Tone,
} from '@/config';
import { IconTile } from '@/components/common';
import { useStockActions, type StockTodo } from '@/hooks';
import { StockStatus, type IStockProduct } from '@/interfaces';
import {
  damageSentence,
  formatDayLabel,
  formatMinimum,
  formatQuantity,
  ownRequestSentence,
  pluralize,
  requestSentence,
} from '@/utils';
import RequestActions from './RequestActions';

type RowProps = {
  icon: Icon;
  tone: Tone;
  /** The sentence that says what is going on. */
  title: string;
  /** Smaller lines under it: when, a note, a number that helps decide. */
  details: (string | null | false | undefined)[];
  actions: ReactNode;
};

const TodoRow = ({
  icon: RowIcon,
  tone,
  title,
  details,
  actions,
}: RowProps) => (
  <Box
    component='li'
    className='flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center'
  >
    <Box className='flex min-w-0 flex-1 items-start gap-3'>
      <IconTile icon={RowIcon} tone={tone} size='sm' round />
      <Box className='min-w-0'>
        <Text className='text-sm font-medium text-default'>{title}</Text>
        {/* The details on one line, so each to-do stays two lines tall. */}
        <Text className='text-xs text-secondary'>
          {details
            .filter(Boolean)
            .map((line) => String(line).replace(/\.$/, ''))
            .join(' · ')}
        </Text>
      </Box>
    </Box>
    {actions && <Box className='lg:shrink-0'>{actions}</Box>}
  </Box>
);

/** "Po vjen: 360 copë, pritet e martë, 28 tetor." when stock is coming. */
const incoming = (p: IStockProduct) =>
  p.inTransit > 0 &&
  `${STOCK_TERMS.inTransit}: ${formatQuantity(p.inTransit, p.unit)}${
    p.nextArrival ? `, pritet ${formatDayLabel(p.nextArrival)}` : ''
  }.`;

/** One to-do as a plain sentence with the one button that settles it. */
const StockTodoItem = ({ todo }: { todo: StockTodo }) => {
  const open = useStockActions();

  switch (todo.kind) {
    case 'decide': {
      const { request, product } = todo;
      return (
        <TodoRow
          icon={IconHandFinger}
          tone='warning'
          title={`${requestSentence(request)}.`}
          details={[
            `Kërkuar ${formatDayLabel(request.createdAt, { time: true })}.`,
            request.note && `Shënimi: “${request.note}”`,
            product &&
              `${STOCK_TERMS.free} tani: ${formatQuantity(product.free, product.unit)}.`,
            product &&
              product.free < request.quantity &&
              'Kujdes: nuk mjaftojnë për këtë kërkesë.',
          ]}
          actions={<RequestActions request={request} size='sm' />}
        />
      );
    }
    case 'damage': {
      const { report } = todo;
      return (
        <TodoRow
          icon={IconAlertOctagon}
          tone='warning'
          title={`${damageSentence(report)}.`}
          details={[
            `Raportuar ${formatDayLabel(report.createdAt, { time: true })}${
              report.photos.length > 0
                ? `, me ${pluralize(report.photos.length, 'foto', 'foto')}`
                : ''
            }.`,
            `“${report.description}”`,
            report.project && `Projekti: ${report.project.title}.`,
            report.affectsStock &&
              'Nuk mund të merren nga depoja derisa të vendosni.',
          ]}
          actions={
            <Button
              size='sm'
              leftSection={<IconGavel size={16} aria-hidden />}
              onClick={() => open({ kind: 'damageDetails', report })}
            >
              {STOCK_ACTIONS.decideDamage}
            </Button>
          }
        />
      );
    }
    case 'restock': {
      const { product } = todo;
      const look = STOCK_STATUS_LOOKS[product.status];
      return (
        <TodoRow
          icon={look.icon}
          tone={look.tone}
          title={
            product.status === StockStatus.OUT
              ? `${product.name} mbaroi.`
              : `${product.name}: kanë mbetur vetëm ${formatQuantity(product.free, product.unit)}.`
          }
          details={[
            product.status === StockStatus.OUT
              ? STOCK_STATUS_HINTS[StockStatus.OUT]
              : `${STOCK_TERMS.minQuantity} është ${formatMinimum(product.minQuantity, product.unit)}. Duhet porositur.`,
            incoming(product),
          ]}
          actions={
            <Button
              size='sm'
              variant='light'
              leftSection={<IconPackageImport size={16} aria-hidden />}
              onClick={() => open({ kind: 'in', productId: product.id })}
            >
              {STOCK_ACTIONS.stockIn}
            </Button>
          }
        />
      );
    }
    case 'receive': {
      const { shipment } = todo;
      const day = formatDayLabel(shipment.expectedAt);
      const late =
        differenceInCalendarDays(parseISO(shipment.expectedAt), new Date()) < 0;
      const [first, ...rest] = shipment.lines;
      return (
        <TodoRow
          icon={IconTruckDelivery}
          tone='info'
          title={`${shipment.name}${shipment.origin ? ` nga ${shipment.origin}` : ''} ${
            late ? `duhej të arrinte ${day}` : `pritet ${day}`
          }.`}
          details={[
            first &&
              `Sjell: ${formatQuantity(first.quantity, first.product.unit)} ${first.product.name}${
                rest.length > 0
                  ? ` dhe ${pluralize(rest.length, 'produkt tjetër', 'produkte të tjera')}`
                  : ''
              }.`,
            'Kur të arrijë, shtypni butonin dhe malli hyn në depo.',
          ]}
          actions={
            <Button
              size='sm'
              color='success'
              leftSection={<IconTruckDelivery size={16} aria-hidden />}
              onClick={() => open({ kind: 'receive', shipment })}
            >
              {STOCK_ACTIONS.receive}
            </Button>
          }
        />
      );
    }
    default: {
      // 'mine': the requester's own request.
      const { request } = todo;
      const look = STOCK_REQUEST_STATUS_LOOKS[request.status];
      return (
        <TodoRow
          icon={look.icon}
          tone={look.tone}
          title={`${ownRequestSentence(request)} ${OWN_REQUEST_PHRASES[request.status] ?? ''}`}
          details={[
            `Dërguar ${formatDayLabel(request.createdAt, { time: true })}.`,
            request.rejectReason && `Arsyeja: “${request.rejectReason}”`,
          ]}
          actions={<RequestActions request={request} size='sm' />}
        />
      );
    }
  }
};

export default StockTodoItem;
