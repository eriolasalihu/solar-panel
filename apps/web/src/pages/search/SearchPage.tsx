import { Box, Button, Tabs, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import {
  IconArrowRight,
  IconLayoutGrid,
  IconSearch,
  IconSearchOff,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSearchModule, useSearchPreview } from '@/api/queries';
import {
  Card,
  DpPageHeader,
  DpPagination,
  EmptyState,
  LoadState,
  SearchInput,
} from '@/components/common';
import { SearchResultRow, useSearchRecent } from '@/components/search';
import {
  SEARCH_MIN_CHARS,
  SEARCH_MODULE_LOOKS,
  searchResultPath,
} from '@/config';
import {
  SEARCH_MODULES,
  type PaginationState,
  type SearchModule,
  type SearchResult,
} from '@/interfaces';
import { useIsLogistics } from '@/hooks';
import { pluralize } from '@/utils';

const ALL = 'ALL';
const PREVIEW_LIMIT = 5;

const isModule = (value: string | null): value is SearchModule =>
  (SEARCH_MODULES as readonly string[]).includes(value ?? '');

/**
 * /kerko: "Të gjitha rezultatet" of the header search. The words, the tab
 * and the page live in the URL (?q=&modul=&faqe=), so a link or a reload
 * shows the same. "Të gjitha" groups every module (5 each); a module's
 * tab lists all of its hits, 20 a page.
 */
const SearchPage = () => {
  // The stock manager searches products only (the API decides the same).
  const logistics = useIsLogistics();
  const modules = logistics
    ? SEARCH_MODULES.filter((m) => m === 'PRODUCT')
    : SEARCH_MODULES;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const [q] = useDebouncedValue(text.trim(), 300);
  const moduleParam = params.get('modul');
  const module = isModule(moduleParam) ? moduleParam : null;
  const page = Math.max(1, Number(params.get('faqe')) || 1);
  const [pageSize, setPageSize] = useState(20);
  const { add } = useSearchRecent();

  // The typed words go to the URL (the page back to 1).
  useEffect(() => {
    setParams(
      (prev) => {
        if ((prev.get('q') ?? '') === q) return prev;
        const next = new URLSearchParams(prev);
        if (q) next.set('q', q);
        else next.delete('q');
        next.delete('faqe');
        return next;
      },
      { replace: true },
    );
  }, [q, setParams]);

  const setTab = (value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === ALL) next.delete('modul');
        else next.set('modul', value);
        next.delete('faqe');
        return next;
      },
      { replace: true },
    );
  const setPage = (n: number) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (n > 1) next.set('faqe', String(n));
        else next.delete('faqe');
        return next;
      },
      { replace: true },
    );

  const preview = useSearchPreview(q);
  const list = useSearchModule(module, q, page, pageSize);
  const groups = preview.data?.groups ?? [];
  const totalOf = (m: SearchModule) =>
    groups.find((g) => g.module === m)?.total ?? 0;
  const total = groups.reduce((sum, g) => sum + g.total, 0);
  const ready = q.length >= SEARCH_MIN_CHARS;

  const open = (result: SearchResult) => {
    add(result);
    void navigate(searchResultPath(result));
  };
  const rows = (results: SearchResult[]) => (
    <Box className='flex flex-col'>
      {results.map((r) => (
        <SearchResultRow
          key={`${r.module}-${r.id}`}
          result={r}
          query={q}
          onOpen={() => open(r)}
        />
      ))}
    </Box>
  );

  const pageTotal = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(pageTotal / pageSize));
  const pagination: PaginationState<SearchResult> = {
    page,
    pages,
    pageSize,
    total: pageTotal,
    from: pageTotal === 0 ? 0 : (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, pageTotal),
    pageItems: list.data?.results ?? [],
    setPage,
    setPageSize: (size) => {
      setPageSize(size);
      setPage(1);
    },
  };

  return (
    <>
      <DpPageHeader
        title='Kërko'
        description={
          ready && preview.data
            ? `${pluralize(total, 'rezultat', 'rezultate')} për «${q}».`
            : 'Projektet, raportet e terrenit, produktet, takimet, njerëzit dhe shënimet tuaja.'
        }
        className='mb-5'
      />
      <SearchInput
        value={text}
        onChange={setText}
        placeholder='Emri i klientit, qyteti, kodi i projektit, SKU…'
        label='Kërko në aplikacion'
        size='lg'
        className='mb-4 w-full'
      />

      {!ready ? (
        <EmptyState icon={IconSearch}>
          Shkruani të paktën {SEARCH_MIN_CHARS} shkronja.
        </EmptyState>
      ) : (
        <Tabs value={module ?? ALL} onChange={(v) => v && setTab(v)}>
          <Tabs.List mb='md'>
            <Tabs.Tab
              value={ALL}
              leftSection={<IconLayoutGrid size={16} aria-hidden />}
            >
              Të gjitha <span className='tabular-nums'>{total || ''}</span>
            </Tabs.Tab>
            {modules.map((m) => {
              const look = SEARCH_MODULE_LOOKS[m];
              const TabIcon = look.icon;
              return (
                <Tabs.Tab
                  key={m}
                  value={m}
                  leftSection={<TabIcon size={16} aria-hidden />}
                  disabled={
                    preview.isSuccess && totalOf(m) === 0 && m !== module
                  }
                >
                  {look.label}{' '}
                  <span className='tabular-nums'>{totalOf(m) || ''}</span>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>

          {module === null ? (
            <LoadState
              loading={preview.isLoading}
              rows={5}
              error={preview.isError ? 'Kërkimi nuk funksionoi.' : null}
              empty={
                groups.length === 0 && (
                  <EmptyState icon={IconSearchOff}>
                    Asgjë për «{q}». Provo emrin e klientit, qytetin ose kodin e
                    projektit.
                  </EmptyState>
                )
              }
            >
              <Box className='flex flex-col gap-4'>
                {SEARCH_MODULES.map((m) => {
                  const group = groups.find((g) => g.module === m);
                  if (!group) return null;
                  const look = SEARCH_MODULE_LOOKS[m];
                  return (
                    <Card key={m} className='p-2'>
                      <Box className='flex items-center justify-between px-2.5 pb-1 pt-1.5'>
                        <Text className='text-sm font-semibold text-default'>
                          {look.label}{' '}
                          <span className='font-normal tabular-nums text-secondary'>
                            {group.total}
                          </span>
                        </Text>
                        {group.total > PREVIEW_LIMIT && (
                          <Button
                            variant='subtle'
                            size='compact-sm'
                            rightSection={
                              <IconArrowRight size={14} aria-hidden />
                            }
                            onClick={() => setTab(m)}
                          >
                            Shiko të gjitha {group.total}
                          </Button>
                        )}
                      </Box>
                      {rows(group.results)}
                    </Card>
                  );
                })}
              </Box>
            </LoadState>
          ) : (
            <LoadState
              loading={list.isLoading}
              rows={6}
              error={list.isError ? 'Kërkimi nuk funksionoi.' : null}
              empty={
                pageTotal === 0 && (
                  <EmptyState icon={IconSearchOff}>
                    Asgjë te {SEARCH_MODULE_LOOKS[module].label.toLowerCase()}{' '}
                    për «{q}».
                  </EmptyState>
                )
              }
            >
              <Card className='p-2'>{rows(list.data?.results ?? [])}</Card>
              <DpPagination pagination={pagination} className='mt-3' />
            </LoadState>
          )}
        </Tabs>
      )}
    </>
  );
};

export default SearchPage;
