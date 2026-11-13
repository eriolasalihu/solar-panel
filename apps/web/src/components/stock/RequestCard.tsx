import { Anchor, Box, Text } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStockProductById } from '@/api/queries';
import { Card, IconTile, StatusPill, TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import { isEnough, STOCK_REQUEST_STATUS_LOOKS } from '@/config';
import { StockRequestStatus, type IStockRequest } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import {
  formatDate,
  formatQuantity,
  formatWeekdayDate,
  pluralize,
} from '@/utils';
import RequestActions from './RequestActions';

type StepState = 'done' | 'current' | 'todo' | 'refused';

/** One step of the request's way: ✓ behind us, the number now, grey ahead. */
const Step = ({
  state,
  number,
  children,
}: {
  state: StepState;
  number: number;
  children: ReactNode;
}) => (
  <Box
    component='li'
    aria-current={state === 'current' ? 'step' : undefined}
    className='flex shrink-0 items-center gap-2'
  >
    <span
      aria-hidden
      className={cx(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
        state === 'done' && 'bg-success-solid text-on-primary',
        state === 'refused' && 'bg-danger-solid text-on-primary',
        state === 'current' && 'bg-navy text-on-navy ring-4 ring-primary/15',
        state === 'todo' && 'bg-surface-muted text-tertiary ring-1 ring-line',
      )}
    >
      {state === 'done' ? (
        <IconCheck size={14} stroke={2.6} />
      ) : state === 'refused' ? (
        <IconX size={14} stroke={2.6} />
      ) : (
        number
      )}
    </span>
    <span
      className={cx(
        'text-sub',
        state === 'done' && 'font-medium text-success-fg',
        state === 'refused' && 'font-medium text-danger-fg',
        state === 'current' && 'font-semibold text-default',
        state === 'todo' && 'text-tertiary',
      )}
    >
      {children}
    </span>
  </Box>
);

const Joint = () => (
  <Box
    component='li'
    aria-hidden
    className='h-px w-6 shrink-0 bg-line-strong max-sm:hidden'
  />
);

const day = (iso: string | null) => (iso ? formatDate(iso, 'dd.MM') : '');

/** Reported → answered → taken, as on "Rregulli i stokut". */
const Steps = ({ request: r }: { request: IStockRequest }) => {
  if (r.status === StockRequestStatus.CANCELLED) {
    return (
      <Text className='text-sub text-secondary'>
        U anulua {day(r.cancelledAt)}
      </Text>
    );
  }
  const decider = r.decidedBy?.fullName ?? 'Stoku';
  const answered =
    r.status === StockRequestStatus.APPROVED ||
    r.status === StockRequestStatus.ISSUED;
  return (
    <Box
      component='ol'
      aria-label='Rruga e kërkesës'
      className='flex flex-wrap items-center gap-x-3 gap-y-2'
    >
      <Step state='done' number={1}>
        Kërkesa u raportua {day(r.createdAt)}
      </Step>
      <Joint />
      {r.status === StockRequestStatus.REJECTED ? (
        <Step state='refused' number={2}>
          {decider} e refuzoi {day(r.decidedAt)}
        </Step>
      ) : answered ? (
        <Step state='done' number={2}>
          {decider} e miratoi {day(r.decidedAt)}
        </Step>
      ) : (
        <Step state='current' number={2}>
          Stoku miraton
        </Step>
      )}
      {r.status !== StockRequestStatus.REJECTED && (
        <>
          <Joint />
          {r.status === StockRequestStatus.ISSUED ? (
            <Step state='done' number={3}>
              U mor {day(r.issuedAt)}
              {r.issuedBy && ` · shënoi ${r.issuedBy.fullName}`}
            </Step>
          ) : (
            <Step
              state={
                r.status === StockRequestStatus.APPROVED ? 'current' : 'todo'
              }
              number={3}
            >
              Merret nga depoja
            </Step>
          )}
        </>
      )}
    </Box>
  );
};

/**
 * One request as a card: its state (and for how long it has waited),
 * whether the warehouse covers it, who asked and when; the quantity and
 * the product, for which project, how many are free; its way through the
 * stock rule; the note or the reason it was refused; and, at the right,
 * the same buttons the table had (approve, refuse, mark as taken, cancel).
 */
const RequestCard = ({
  request: r,
  withActions,
}: {
  request: IStockRequest;
  /** False for those who can't act on requests. */
  withActions: boolean;
}) => {
  const free = useStockProductById(r.product.id)?.free;
  const look = STOCK_REQUEST_STATUS_LOOKS[r.status];
  const pending = r.status === StockRequestStatus.PENDING;
  const short = pending && !isEnough(free, r.quantity);
  const waited = differenceInCalendarDays(new Date(), parseISO(r.createdAt));

  return (
    <Card
      component='li'
      padding='none'
      className={cx(
        'flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:gap-6',
        short && '!ring-danger-line',
        r.status === StockRequestStatus.APPROVED && '!ring-primary/40',
      )}
    >
      <Box className='flex min-w-0 flex-1 gap-4'>
        <IconTile
          icon={look.icon}
          tone={look.tone}
          className='!h-12 !w-12 shrink-0 !rounded-[14px] max-sm:hidden'
        />
        <Box className='min-w-0 flex-1'>
          <Box className='flex flex-wrap items-center gap-x-2.5 gap-y-1.5'>
            <StatusPill
              size='sm'
              look={
                pending
                  ? {
                      ...look,
                      label: `${look.label} · ${waited === 0 ? 'sot' : pluralize(waited, 'ditë', 'ditë')}`,
                    }
                  : look
              }
            />
            {pending && free !== undefined && free !== null && (
              <TagPill
                tone={short ? 'danger' : 'success'}
                label={
                  short
                    ? `Mungojnë ${formatQuantity(r.quantity - free, r.product.unit)}`
                    : 'Stoku mbulon'
                }
              />
            )}
            <Text className='text-sub text-secondary'>
              Kërkoi{' '}
              <span className='font-bold text-default'>
                {r.requestedBy.fullName}
              </span>{' '}
              · {formatWeekdayDate(r.createdAt)} · #{r.id}
            </Text>
          </Box>

          <Box className='mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1'>
            <Text className='text-[28px] font-extrabold leading-tight tabular-nums tracking-tightest text-default sm:text-[32px]'>
              {formatQuantity(r.quantity, r.product.unit)}
            </Text>
            <Text className='text-lead font-bold text-default sm:text-title'>
              {r.product.name}
            </Text>
            <Text className='text-sub text-secondary'>
              <span className='font-mono text-caption'>{r.product.sku}</span>
              {r.project && (
                <>
                  {' · për '}
                  <Anchor
                    component={Link}
                    to={projectPath(r.project.id)}
                    className='font-semibold text-primary-fg'
                  >
                    {r.project.title}
                  </Anchor>
                </>
              )}
              {free !== undefined &&
                free !== null &&
                ` · në depo ${formatQuantity(free, r.product.unit)}`}
            </Text>
          </Box>

          <Box className='mt-3'>
            <Steps request={r} />
          </Box>

          {r.rejectReason && (
            <Text className='mt-2.5 text-sub text-danger-fg'>
              Arsyeja: {r.rejectReason}
            </Text>
          )}
          {r.note && (
            <Text className='mt-2.5 text-sub text-secondary'>{r.note}</Text>
          )}
        </Box>
      </Box>

      {withActions && (
        // The buttons stacked at the right (side by side on a phone); the
        // stock note they carry is already on the card's first line.
        <Box className='empty:hidden lg:w-[230px] lg:shrink-0 [&>div>div.self-center]:!hidden lg:[&>div]:flex-col lg:[&>div]:items-stretch [&_button]:w-full'>
          <RequestActions request={r} stockOnPhone={false} />
        </Box>
      )}
    </Card>
  );
};

export default RequestCard;
