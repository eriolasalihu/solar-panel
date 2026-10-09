import { ActionIcon, Box, Menu, Tooltip } from '@mantine/core';
import {
  IconCheck,
  IconDotsVertical,
  IconMapPin,
  IconPhone,
  IconReport,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { AgendaKind, type IAgendaItem } from '@/interfaces';
import { engineerFieldPath } from '@/routes/paths';
import { telHref } from '@/utils';
import { isAgendaEvent } from './AgendaLook';

type AgendaActionsProps = {
  item: IAgendaItem;
  /** The project's title, for the buttons' screen-reader names. */
  title: string;
  done: boolean;
  /** The client's phone, from the engineer's projects; null hides "Thirr". */
  phone: string | null;
  /** The project's city; null hides "Harta". */
  city: string | null;
  saving: boolean;
  onDone: (id: number) => void;
};

// Visits and work happen on site, so they get "Raport" (the quick field
// report). Offers and deadlines are desk work.
const FIELD_KINDS = new Set([AgendaKind.VISIT, AgendaKind.WORK]);

const mapsHref = (place: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

const ITEM = 'min-h-[44px] text-base';

/**
 * At most two thumb-sized buttons at the end of an agenda row, so a long
 * day stays a short list: a round ✓ ("U krye", green once done) and a ⋯
 * menu with "Thirr", "Harta" and "Raport" (only those the data allows).
 */
const AgendaActions = ({
  item,
  title,
  done,
  phone,
  city,
  saving,
  onDone,
}: AgendaActionsProps) => {
  const canFinish = isAgendaEvent(item);
  const report = item.projectId !== null && FIELD_KINDS.has(item.kind);
  const call = !done && phone;
  const map = !done && city;
  const menu = report || call || map;
  if (!canFinish && !menu) return null;

  return (
    <Box className='flex shrink-0 items-center gap-1 pr-2'>
      {canFinish &&
        (done ? (
          <span
            className='flex h-11 w-11 items-center justify-center'
            aria-hidden
          >
            <span className='flex h-8 w-8 items-center justify-center rounded-full bg-success-solid text-white'>
              <IconCheck size={18} stroke={3} />
            </span>
          </span>
        ) : (
          <Tooltip label='U krye' withArrow>
            <ActionIcon
              size={44}
              radius='xl'
              variant='subtle'
              loading={saving}
              onClick={() => onDone(item.id)}
              aria-label={`Shëno të kryer: ${title}`}
              className='text-secondary hover:text-success-fg'
            >
              <span className='flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-line-strong'>
                <IconCheck size={18} stroke={2.5} />
              </span>
            </ActionIcon>
          </Tooltip>
        ))}
      {menu && (
        <Menu position='bottom-end' shadow='md' width={220} withinPortal>
          <Menu.Target>
            <ActionIcon
              size={44}
              radius='xl'
              variant='subtle'
              aria-label={`Më shumë për ${title}`}
              className='text-secondary'
            >
              <IconDotsVertical size={20} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {call && (
              <Menu.Item
                component='a'
                href={telHref(phone)}
                className={ITEM}
                leftSection={<IconPhone size={18} aria-hidden />}
                aria-label={`Thirr klientin e ${title}: ${phone}`}
              >
                Thirr klientin
              </Menu.Item>
            )}
            {map && (
              <Menu.Item
                component='a'
                href={mapsHref(city)}
                target='_blank'
                rel='noopener noreferrer'
                className={ITEM}
                leftSection={<IconMapPin size={18} aria-hidden />}
                aria-label={`Hap ${city} në hartë (dritare e re)`}
              >
                Hap në hartë
              </Menu.Item>
            )}
            {report && (
              <Menu.Item
                component={Link}
                to={engineerFieldPath(item.projectId)}
                className={ITEM}
                leftSection={<IconReport size={18} aria-hidden />}
                aria-label={`Shkruaj raport për ${title}`}
              >
                Shkruaj raport
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      )}
    </Box>
  );
};

export default AgendaActions;
