import { Box, Button, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card, TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import { customsReleasePath, customsRequestPath } from '@/routes/paths';
import { dayMonth, num } from '../model/customsText';
import type { Attention, WaitingProject } from '../model/customsView';

interface WaitingProjectsCardProps {
  waiting: WaitingProject[];
  canRequest: boolean;
}

interface AttentionCardProps {
  items: Attention[];
}

const CARD_TITLE = 'text-title text-default';

/** The projects with a reservation or an open release, and the next action. */
export const WaitingProjectsCard = ({
  waiting,
  canRequest,
}: WaitingProjectsCardProps) => (
  <Card padding='none' className='p-5'>
    <Title order={2} className={CARD_TITLE}>
      Projektet që presin material
    </Title>
    {waiting.length === 0 && (
      <Text className='mt-2 text-sub text-secondary'>
        Asnjë projekt nuk pret material nga dogana.
      </Text>
    )}
    {waiting.map((entry, index) => (
      <Box
        key={entry.key}
        className={cx('pt-3', index > 0 && 'mt-3 border-t border-line')}
      >
        <Box className='flex items-start justify-between gap-2'>
          <Text className='text-lead font-bold text-default'>
            {entry.project.title}
            {entry.project.kind && ` · ${entry.project.kind}`}
          </Text>
          <Box className='shrink-0'>
            <TagPill
              label={entry.release ? 'Në zhdoganim' : 'Rezervuar'}
              tone={entry.release ? 'warning' : 'neutral'}
            />
          </Box>
        </Box>
        <Text className='mt-1 text-sub text-secondary'>
          {num(entry.quantity)} ×{' '}
          <span className='font-mono'>{entry.product.sku}</span>
          {entry.neededOn && ` · duhet deri më ${dayMonth(entry.neededOn)}`}
        </Text>
        {entry.release ? (
          <Text
            component={Link}
            to={customsReleasePath(entry.release.number)}
            className='mt-1.5 inline-block text-sub font-bold text-primary-fg hover:underline'
          >
            Ndiq dërgesën →
          </Text>
        ) : (
          canRequest && (
            <Button
              size='sm'
              variant='light'
              className='mt-2'
              component={Link}
              to={customsRequestPath({
                productId: entry.product.id,
                quantity: entry.quantity,
                destination: 'site',
                projectId: entry.project.id,
                reservationId: entry.reservationId ?? undefined,
              })}
            >
              Dërgo nga dogana
            </Button>
          )
        )}
      </Box>
    ))}
  </Card>
);

/** "Vëmendje": what needs someone, with a red or amber dot. */
export const AttentionCard = ({ items }: AttentionCardProps) => (
  <Card padding='none' className='p-5'>
    <Title order={2} className={CARD_TITLE}>
      Vëmendje
    </Title>
    {items.length === 0 && (
      <Text className='mt-2 text-sub text-secondary'>
        Asgjë për t&apos;u rregulluar tani.
      </Text>
    )}
    <Box component='ul' className='m-0 mt-2 flex list-none flex-col gap-3 p-0'>
      {items.map((item) => (
        <Box component='li' key={item.key} className='flex gap-2.5'>
          <Box
            aria-hidden
            className={cx(
              'mt-[7px] h-2 w-2 shrink-0 rounded-full',
              item.level === 'red' ? 'bg-danger-solid' : 'bg-warning-solid',
            )}
          />
          <Text className='text-sub text-default'>
            <span className='sr-only'>
              {item.level === 'red' ? 'Urgjente: ' : 'Kujdes: '}
            </span>
            <b className='font-bold'>{item.lead}</b>
            {item.rest}
          </Text>
        </Box>
      ))}
    </Box>
  </Card>
);
