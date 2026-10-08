import { Box, Text } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState } from '@/components/common';
import { AGENDA_ACCENT_CLASSES, ENGINEER_TEXT } from '@/config';
import { AgendaKind, type IAgendaItem } from '@/interfaces';
import { engineerCalcPath, engineerProjectPath } from '@/routes/paths';

const ROW_CLASS =
  'flex min-h-[64px] w-full items-stretch gap-3 overflow-hidden py-3 pl-0 pr-2';

/** An offer opens the calculator for its client; the rest open the project. */
const linkOf = (item: IAgendaItem) => {
  if (item.projectId === null) return null;
  return item.kind === AgendaKind.OFFER
    ? engineerCalcPath(item.projectId)
    : engineerProjectPath(item.projectId);
};

/**
 * "Agjenda e ditës" by hour: a coloured bar on the left (navy for work and
 * visits, sun yellow for offers and deadlines), a chevron where a row opens.
 */
const AgendaList = ({ items }: { items: IAgendaItem[] }) => {
  if (items.length === 0) {
    return <EmptyState>{ENGINEER_TEXT.agendaEmpty}</EmptyState>;
  }
  return (
    <Box component='ol' className='flex flex-col gap-2'>
      {items.map((item) => {
        const to = linkOf(item);
        const content = (
          <>
            <span
              aria-hidden
              className={`-my-3 w-1.5 shrink-0 ${AGENDA_ACCENT_CLASSES[item.kind]}`}
            />
            <Text className='w-14 shrink-0 pt-0.5 text-base font-bold tabular-nums text-default'>
              {item.time ?? (
                <>
                  <span aria-hidden>—</span>
                  <span className='sr-only'>Pa orë</span>
                </>
              )}
            </Text>
            <Box className='min-w-0 flex-1'>
              <Text className='text-base font-semibold text-default'>
                {item.title}
              </Text>
              <Text className='text-base text-secondary'>{item.detail}</Text>
            </Box>
            {to && (
              <IconChevronRight
                size={22}
                aria-hidden
                className='shrink-0 self-center text-tertiary'
              />
            )}
          </>
        );
        return (
          <li key={item.id}>
            {to ? (
              <Card
                component={Link}
                to={to}
                padding='none'
                interactive
                className={`${ROW_CLASS} active:bg-surface-hover`}
              >
                {content}
              </Card>
            ) : (
              <Card padding='none' className={ROW_CLASS}>
                {content}
              </Card>
            )}
          </li>
        );
      })}
    </Box>
  );
};

export default AgendaList;
