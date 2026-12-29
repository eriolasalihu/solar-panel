import {
  ActionIcon,
  Box,
  Button,
  CloseButton,
  Divider,
  Kbd,
  Modal,
  Overlay,
  Popover,
  Skeleton,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  useDebouncedValue,
  useDisclosure,
  useHotkeys,
  useMediaQuery,
  useOs,
} from '@mantine/hooks';
import {
  IconAlertCircle,
  IconArrowRight,
  IconHistory,
  IconSearch,
  IconSearchOff,
} from '@tabler/icons-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSearchPreview } from '@/api/queries';
import {
  SEARCH_MIN_CHARS,
  SEARCH_MODULE_LOOKS,
  searchResultPath,
} from '@/config';
import {
  SEARCH_MODULES,
  type SearchModule,
  type SearchResult,
} from '@/interfaces';
import { cx, TOP_BAR_CONTROL } from '@/components/common';
import { useIsLogistics } from '@/hooks';
import { searchPath } from '@/routes/paths';
import { SearchResultRow, useSearchRecent } from '@/components/search';

const PLACEHOLDER = 'Kërko projekte, raporte, produkte, njerëz…';

const GroupLabel = ({
  module,
  total,
  onAll,
}: {
  module: SearchModule;
  total?: number;
  onAll?: () => void;
}) => {
  const look = SEARCH_MODULE_LOOKS[module];
  const ModuleIcon = look.icon;
  return (
    <Box className='flex items-center justify-between gap-2 px-2.5 pb-1 pt-3'>
      <Text className='flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-secondary'>
        <ModuleIcon size={13} aria-hidden />
        {look.label}
        {total != null && (
          <span className='font-medium tabular-nums text-tertiary'>
            {total}
          </span>
        )}
      </Text>
      {onAll && (
        <Button
          variant='subtle'
          size='compact-xs'
          rightSection={<IconArrowRight size={12} aria-hidden />}
          onClick={onAll}
        >
          Shiko të gjitha
        </Button>
      )}
    </Box>
  );
};

const Message = ({
  icon: MessageIcon,
  title,
  children,
}: {
  icon: typeof IconSearch;
  title: string;
  children?: React.ReactNode;
}) => (
  <Box className='flex flex-col items-center gap-1.5 px-6 py-10 text-center'>
    <span className='mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-secondary'>
      <MessageIcon size={22} aria-hidden />
    </span>
    <Text className='text-sm font-semibold text-default'>{title}</Text>
    {children && (
      <Text component='div' className='max-w-sm text-sm text-secondary'>
        {children}
      </Text>
    )}
  </Box>
);

/**
 * The search box and what is under it, the same in the desktop dropdown
 * and the phone's full screen: the recent ones while empty, else the hits
 * grouped by module (5 each, "Shiko të gjitha" for more). ↑ ↓ move, ↵
 * opens, Esc closes.
 */
const SearchPanel = ({
  onClose,
  autoFocus,
}: {
  onClose: () => void;
  autoFocus: boolean;
}) => {
  const navigate = useNavigate();
  const listId = useId();
  // The stock manager searches products only (the API decides the same).
  const logistics = useIsLogistics();
  const [query, setQuery] = useState('');
  const [debounced] = useDebouncedValue(query.trim(), 250);
  const [active, setActive] = useState(0);
  const { recent, add, clear } = useSearchRecent();
  const preview = useSearchPreview(debounced);

  const typed = query.trim();
  const showRecent = typed.length < SEARCH_MIN_CHARS;
  const groups = showRecent ? [] : (preview.data?.groups ?? []);
  const flat: SearchResult[] = showRecent
    ? recent
    : groups.flatMap((g) => g.results);
  // The answer for what is typed now (not the previous query's).
  const settled = !preview.isFetching && preview.data?.query === debounced;

  useEffect(() => setActive(0), [debounced, showRecent]);

  const open = (result: SearchResult) => {
    add(result);
    onClose();
    void navigate(searchResultPath(result));
  };
  const openAll = (module?: SearchModule) => {
    onClose();
    void navigate(searchPath(typed, module));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (flat.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + flat.length) % flat.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = flat[active];
      if (hit) open(hit);
      else if (!showRecent) openAll();
    }
  };

  // Keep the row under the arrow keys in view.
  useEffect(() => {
    document
      .getElementById(`${listId}-${active}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  let index = -1;
  const row = (result: SearchResult, openedAt?: string) => {
    index += 1;
    const i = index;
    return (
      <SearchResultRow
        key={`${result.module}-${result.id}`}
        id={`${listId}-${i}`}
        result={result}
        query={showRecent ? '' : typed}
        active={i === active}
        openedAt={openedAt}
        onOpen={() => open(result)}
        onHover={() => setActive(i)}
      />
    );
  };

  let body: React.ReactNode;
  if (showRecent) {
    body =
      recent.length > 0 ? (
        <>
          <Box className='flex items-center justify-between px-2.5 pb-1 pt-3'>
            <Text className='flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-secondary'>
              <IconHistory size={13} aria-hidden />
              Të hapura së fundi
            </Text>
            <Button
              variant='subtle'
              color='neutral'
              size='compact-xs'
              onClick={clear}
            >
              Pastro
            </Button>
          </Box>
          {recent.map((r) => row(r, r.openedAt))}
        </>
      ) : logistics ? (
        <Message icon={IconSearch} title='Kërko produktet e stokut'>
          Emri, kodi (SKU), furnitori ose vendi në depo.
        </Message>
      ) : (
        <Message icon={IconSearch} title='Kërko në gjithë aplikacionin'>
          Projektet, raportet e terrenit, produktet e stokut, takimet, njerëzit
          e kompanisë dhe shënimet tuaja.
        </Message>
      );
  } else if (preview.isError) {
    body = (
      <Message icon={IconAlertCircle} title='Kërkimi nuk funksionoi.'>
        <Button
          variant='default'
          size='xs'
          mt='xs'
          onClick={() => void preview.refetch()}
        >
          Provo përsëri
        </Button>
      </Message>
    );
  } else if (!preview.data || (!settled && groups.length === 0)) {
    body = (
      <Box className='flex flex-col gap-2 p-2.5'>
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} className='flex items-center gap-3'>
            <Skeleton height={36} width={36} radius='md' />
            <Box className='flex-1'>
              <Skeleton height={12} width='55%' mb={6} />
              <Skeleton height={10} width='35%' />
            </Box>
          </Box>
        ))}
      </Box>
    );
  } else if (groups.length === 0) {
    body = (
      <Message icon={IconSearchOff} title={`Asgjë për «${typed}»`}>
        {logistics
          ? 'Provo një fjalë tjetër: emrin e produktit, kodin ose furnitorin.'
          : 'Provo një fjalë tjetër: emrin e klientit, qytetin, kodin e projektit ose SKU-në.'}
      </Message>
    );
  } else {
    body = SEARCH_MODULES.map((module) => {
      const group = groups.find((g) => g.module === module);
      if (!group) return null;
      return (
        <Box
          key={module}
          role='group'
          aria-label={SEARCH_MODULE_LOOKS[module].label}
        >
          <GroupLabel
            module={module}
            total={group.total}
            onAll={
              group.total > group.results.length
                ? () => openAll(module)
                : undefined
            }
          />
          {group.results.map((r) => row(r))}
        </Box>
      );
    });
  }

  return (
    <Box className='flex min-h-0 flex-1 flex-col'>
      <Box className='p-2'>
        <TextInput
          autoFocus={autoFocus}
          data-autofocus
          size='md'
          variant='unstyled'
          placeholder={
            logistics ? 'Kërko produkte: emri, kodi, furnitori…' : PLACEHOLDER
          }
          aria-label='Kërko'
          role='combobox'
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={
            flat.length > 0 ? `${listId}-${active}` : undefined
          }
          maxLength={100}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={onKeyDown}
          leftSection={<IconSearch size={18} aria-hidden />}
          rightSection={
            query ? (
              <CloseButton
                size='sm'
                aria-label='Pastro kërkimin'
                onClick={() => setQuery('')}
              />
            ) : (
              <Kbd size='xs' className='hidden sm:inline-block'>
                Esc
              </Kbd>
            )
          }
          rightSectionPointerEvents={query ? 'all' : 'none'}
          classNames={{ input: 'text-base' }}
        />
      </Box>
      <Divider />
      <Box
        id={listId}
        role='listbox'
        aria-label='Rezultatet'
        className='min-h-0 flex-1 overflow-y-auto px-1.5 pb-2 sm:max-h-[min(62vh,560px)]'
      >
        {body}
      </Box>
      {!showRecent && (
        <>
          <Divider />
          <Box className='flex items-center justify-between gap-3 px-3 py-2'>
            <Text className='hidden items-center gap-1.5 text-xs text-secondary sm:flex'>
              <Kbd size='xs'>↑</Kbd>
              <Kbd size='xs'>↓</Kbd> lëviz
              <Kbd size='xs' ml={6}>
                ↵
              </Kbd>{' '}
              hap
            </Text>
            <Button
              variant='subtle'
              size='compact-sm'
              rightSection={<IconArrowRight size={14} aria-hidden />}
              onClick={() => openAll()}
            >
              Të gjitha rezultatet
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
};

/**
 * "Kërko" in the header, across the whole app (as in DP-Admin): a box that
 * opens the search over the page; Ctrl+K / ⌘K from anywhere. On a
 * phone an icon that opens it full screen. Closes on a new page, and on a
 * phone also when anything in the app's top bar is tapped (the menu, the
 * bell, the profile), which then does its own thing.
 *
 * `tone='navy'`: in the dark top bar, a dark box; on a tablet only the
 * magnifier, so the bar keeps its room.
 */
const GlobalSearch = ({ tone = 'bar' }: { tone?: 'bar' | 'navy' }) => {
  const navy = tone === 'navy';
  const [opened, { open, close }] = useDisclosure(false);
  const phone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const os = useOs();
  const mac = os === 'macos' || os === 'ios';
  const { pathname } = useLocation();
  const trigger = useRef<HTMLButtonElement>(null);
  // Closed by a tap on the top bar: gone at once, so it never fades out
  // under the menu or the notifications that open from that tap.
  const [instant, setInstant] = useState(false);

  useHotkeys([['mod+K', () => (opened ? close() : open())]], []);
  useEffect(() => close(), [pathname, close]);
  useEffect(() => {
    if (!phone || !opened) return undefined;
    const onTap = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest('.mantine-AppShell-header')) {
        setInstant(true);
        close();
      }
    };
    document.addEventListener('pointerdown', onTap, true);
    return () => document.removeEventListener('pointerdown', onTap, true);
  }, [phone, opened, close]);

  if (phone) {
    return (
      <>
        <ActionIcon
          variant='default'
          size={46}
          className={`${TOP_BAR_CONTROL} text-primary-fg`}
          aria-label='Kërko'
          onClick={() => {
            setInstant(false);
            open();
          }}
        >
          <IconSearch size={20} stroke={1.8} />
        </ActionIcon>
        <Modal
          opened={opened}
          onClose={close}
          fullScreen
          transitionProps={{ transition: 'fade', duration: instant ? 0 : 150 }}
          withCloseButton={false}
          padding={0}
          classNames={{
            body: 'flex h-dvh flex-col pt-[env(safe-area-inset-top)]',
          }}
        >
          <SearchPanel onClose={close} autoFocus />
          <Box className='border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
            <Button variant='default' fullWidth onClick={close}>
              Mbyll
            </Button>
          </Box>
        </Modal>
      </>
    );
  }

  return (
    <>
      {opened && (
        // Invisible: a click beside the search closes it, without
        // dimming or blurring the page behind.
        <Overlay fixed backgroundOpacity={0} zIndex={299} onClick={close} />
      )}
      <Popover
        opened={opened}
        onChange={(next) => (next ? open() : close())}
        onClose={() => trigger.current?.focus()}
        width={640}
        position='bottom-end'
        offset={-44}
        shadow='xl'
        radius='lg'
        zIndex={300}
        withinPortal
        trapFocus
        returnFocus
      >
        <Popover.Target>
          <UnstyledButton
            ref={trigger}
            onClick={open}
            aria-haspopup='dialog'
            aria-label='Kërko në aplikacion'
            className={
              navy
                ? 'flex h-10 w-10 items-center justify-center gap-2 rounded-[12px] bg-sidebar-hover text-sidebar-muted ring-1 ring-on-sidebar/10 transition hover:text-on-primary hover:ring-on-sidebar/25 xl:w-[240px] xl:justify-start xl:pl-3.5 xl:pr-2'
                : `${TOP_BAR_CONTROL} flex h-10 w-[220px] items-center gap-2 pl-3.5 pr-2 text-tertiary lg:w-[260px]`
            }
          >
            <IconSearch size={17} stroke={1.8} aria-hidden />
            <Text
              className={cx(
                'flex-1 truncate text-sm',
                navy ? 'hidden text-sidebar-muted xl:block' : 'text-tertiary',
              )}
            >
              Kërko…
            </Text>
            <Kbd
              size='xs'
              className={
                navy
                  ? 'hidden border-on-sidebar/20 bg-sidebar text-sidebar-muted xl:inline-block'
                  : undefined
              }
            >
              {mac ? '⌘' : 'Ctrl'} K
            </Kbd>
          </UnstyledButton>
        </Popover.Target>
        <Popover.Dropdown
          role='dialog'
          aria-label='Kërko'
          className='overflow-hidden p-0'
        >
          <SearchPanel onClose={close} autoFocus />
        </Popover.Dropdown>
      </Popover>
    </>
  );
};

export default GlobalSearch;
