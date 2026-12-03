import {
  Anchor,
  Box,
  Button,
  Group,
  NumberInput,
  Select,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconChevronRight,
  IconCurrencyEuro,
  IconListNumbers,
  IconPackage,
  IconPhone,
  IconShieldCheck,
  IconSolarPanel,
  type Icon,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Callout,
  Card,
  cx,
  DpPageHeader,
  EmptyState,
  IconTile,
  LoadState,
  SearchInput,
  TagPill,
} from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type { OfferStartKind, ProjectKind } from '../api/ofertat';
import { OfertatGate, OfferPart, PartStrip, RadioDot } from '../components';
import { PARTS } from '../components/offerText';
import { useCreateOffer, useOfertatMe, useStartOptions } from '../queries';
import { OFERTAT_PATHS, offerPath } from '../routes';
import { fmtBpLimit, fmtDate, fmtNum } from '../shared/ofertat-format';

const STARTS: { kind: OfferStartKind; title: string; text: string }[] = [
  {
    kind: 'PROJECT',
    title: 'Nga një projekt',
    text: 'Merr klientin, vendin, kulmin dhe skicën e vizitës.',
  },
  {
    kind: 'SIMILAR',
    title: 'Nga një ofertë e ngjashme',
    text: 'Kopjon sistemin dhe kushtet. Kostot merren të sotmet.',
  },
  {
    kind: 'ZERO',
    title: 'Nga zero',
    text: 'Mjafton lloji i projektit dhe numri i paneleve.',
  },
];

/** What the closed parts will hold (8.2). */
const CLOSED_TEXT: Record<string, string> = {
  sistemi: 'Vargjet, invertorët, fuqia dhe kontrollet teknike.',
  kostot: 'Sasitë nga receta dhe kostot nga Stoku.',
  cmimi: 'Marzha e synuar, çmimi dhe vendi i tij mes kostos dhe tregut.',
  kushtet: 'Plani i pagesave, vlefshmëria, afati dhe përjashtimet standarde.',
};

const AFTER: [Icon, string, string][] = [
  [
    IconSolarPanel,
    'Sistemi',
    'Vargjet dhe invertorët propozohen nga numri i paneleve dhe kontrollohen teknikisht.',
  ],
  [IconListNumbers, 'Sasitë', 'Llogariten nga receta e llojit të projektit.'],
  [
    IconPackage,
    'Kostot',
    'Merren nga Stoku, bashkë me atë që është në stok ose në rrugë.',
  ],
  [IconCurrencyEuro, 'Çmimi', 'Propozohet nga marzha standarde'],
  [
    IconShieldCheck,
    'Roja',
    'Kontrollon çdo ndryshim dhe tregon çfarë duhet rregulluar.',
  ],
];

const TYPES = [
  { value: 'KULM', label: 'Kulm' },
  { value: 'TOKE', label: 'Tokë' },
];

/** Ofertë e re · si hapet (8.2). */
const NewOfferPage = () => (
  <OfertatGate>
    <NewOffer />
  </OfertatGate>
);

const NewOffer = () => {
  const { me } = useOfertatMe();
  const options = useStartOptions();
  const create = useCreateOffer();
  const navigate = useNavigate();
  const [start, setStart] = useState<OfferStartKind>('PROJECT');
  const [projectId, setProjectId] = useState<number | null>(null);
  const [similarId, setSimilarId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<ProjectKind>('KULM');
  const [roof, setRoof] = useState<string | null>(null);
  const [panels, setPanels] = useState<number | ''>('');
  const [fromSketch, setFromSketch] = useState(false);
  const data = options.data;

  if (!me.can.prepare) {
    return (
      <EmptyState title='Pa leje' className='mt-10'>
        Ofertat i hapin pronarët, inxhinierët dhe administratorët.
      </EmptyState>
    );
  }

  const similar = data?.offers.find((o) => o.id === similarId) ?? null;
  const pickProject = (id: number) => {
    const p = data?.projects.find((x) => x.id === id);
    if (!p) return;
    setProjectId(id);
    setType(p.projectType);
    setRoof(p.roofType);
    setPanels(p.panelCount ?? '');
    setFromSketch(p.panelCount !== null);
  };
  const recipeFor = (t: ProjectKind, r: string | null) =>
    data?.recipes.find((x) => x.projectType === t && x.roofType === r) ??
    data?.recipes.find((x) => x.projectType === t && x.roofType === null) ??
    null;
  const recipe =
    start === 'SIMILAR' ? true : recipeFor(type, type === 'KULM' ? roof : null);
  const typeWord = type === 'KULM' ? 'kulm' : 'tokë';
  const ready =
    start === 'SIMILAR'
      ? similarId !== null
      : Boolean(recipe) &&
        typeof panels === 'number' &&
        panels > 0 &&
        (start !== 'PROJECT' || projectId !== null) &&
        (type === 'TOKE' || roof !== null);
  const q = search.trim().toLowerCase();
  const offers = (data?.offers ?? []).filter(
    (o) =>
      !q ||
      `${o.number} ${o.siteName} ${o.clientName}`.toLowerCase().includes(q),
  );

  const submit = () =>
    create.mutate(
      start === 'SIMILAR'
        ? { start, similarOfferId: similarId ?? undefined }
        : {
            start,
            projectId:
              start === 'PROJECT' ? (projectId ?? undefined) : undefined,
            projectType: type,
            roofType: type === 'KULM' ? roof : null,
            panelCount: typeof panels === 'number' ? panels : undefined,
          },
      { onSuccess: (r) => void navigate(offerPath(r.id)) },
    );

  return (
    <Box>
      <Anchor
        component={Link}
        to={OFERTAT_PATHS.LIST}
        className='mb-2 inline-flex items-center gap-1 text-sub'
      >
        <IconArrowLeft size={14} /> Ofertat
      </Anchor>
      <DpPageHeader
        title='Ofertë e re'
        description='Pesë pjesë në një faqe. Hapet e para, të tjerat mbushen vetë.'
        className='mb-4'
      />
      <Box mb='md'>
        <PartStrip
          items={PARTS.map((p) => ({
            ...p,
            state: p.no === 1 ? 'active' : 'idle',
          }))}
        />
      </Box>

      <LoadState
        loading={options.isPending}
        error={options.isError ? getApiErrorMessage(options.error) : null}
        empty={null}
      >
        {data && (
          <Box className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start'>
            <Box className='flex flex-col gap-4'>
              <OfferPart
                id='projekti'
                no={1}
                title='Nga çka nis oferta'
                description='Zgjidh një nisje. Sa më shumë të dhëna të gatshme, aq më pak shkruan.'
              >
                <Box
                  className='grid gap-2 sm:grid-cols-2'
                  role='radiogroup'
                  aria-label='Nga çka nis oferta'
                >
                  {STARTS.map((s) => (
                    <UnstyledButton
                      key={s.kind}
                      role='radio'
                      aria-checked={start === s.kind}
                      onClick={() => setStart(s.kind)}
                      className={cx(
                        'flex items-start gap-3 rounded-tile p-3 text-left ring-1 ring-inset transition-colors',
                        s.kind === 'ZERO' && 'sm:col-span-2',
                        start === s.kind
                          ? 'bg-primary-soft ring-primary'
                          : 'bg-surface ring-line hover:bg-surface-hover',
                      )}
                    >
                      <Box mt={2}>
                        <RadioDot on={start === s.kind} />
                      </Box>
                      <Box>
                        <Text className='text-sub font-bold text-default'>
                          {s.title}
                        </Text>
                        <Text className='text-caption text-secondary'>
                          {s.text}
                        </Text>
                      </Box>
                    </UnstyledButton>
                  ))}
                </Box>

                {start === 'PROJECT' && (
                  <Box mt='md'>
                    <Text className='text-label uppercase tracking-label text-secondary'>
                      Projektet në fazën 1 · Kërkesa &amp; vizita
                    </Text>
                    {data.projects.length === 0 ? (
                      <Text className='mt-2 text-sub text-secondary'>
                        Asnjë projekt në fazën 1 ose 2. Zgjidh «Nga zero».
                      </Text>
                    ) : (
                      <Box
                        className='mt-2 flex max-h-96 flex-col gap-2 overflow-y-auto'
                        role='radiogroup'
                        aria-label='Projekti'
                      >
                        {data.projects.map((p) => (
                          <UnstyledButton
                            key={p.id}
                            role='radio'
                            aria-checked={projectId === p.id}
                            onClick={() => pickProject(p.id)}
                            className={cx(
                              'flex w-full items-center gap-3 rounded-tile px-3 py-2.5 text-left ring-1 ring-inset transition-colors',
                              projectId === p.id
                                ? 'bg-primary-soft ring-primary'
                                : 'bg-surface ring-line hover:bg-surface-hover',
                            )}
                          >
                            <RadioDot on={projectId === p.id} />
                            <Box className='min-w-0 flex-1'>
                              <Text className='text-sub font-semibold text-default'>
                                {p.title}
                              </Text>
                              <Text className='text-caption text-secondary'>
                                {[
                                  p.client,
                                  p.location,
                                  p.visitDate
                                    ? `vizita më ${fmtDate(p.visitDate, false)}`
                                    : null,
                                  p.offerNumber
                                    ? `ka ofertën ${p.offerNumber}`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Text>
                            </Box>
                            <Group
                              gap={6}
                              justify='flex-end'
                              className='shrink-0'
                            >
                              <TagPill
                                label={`${p.projectType === 'KULM' ? 'Kulm' : 'Tokë'}${p.roofLabel ? ` · ${p.roofLabel.toLowerCase()}` : ''}`}
                              />
                              <TagPill
                                label={
                                  p.panelCount
                                    ? `Skica: ${fmtNum(p.panelCount)} panele`
                                    : 'pa skicë'
                                }
                                tone={p.panelCount ? 'info' : 'neutral'}
                              />
                            </Group>
                          </UnstyledButton>
                        ))}
                      </Box>
                    )}
                  </Box>
                )}

                {start === 'SIMILAR' && (
                  <Box mt='md'>
                    <SearchInput
                      value={search}
                      onChange={setSearch}
                      label='Kërko ofertën'
                      placeholder='Kërko numrin, vendin ose klientin'
                    />
                    <Box
                      className='mt-2 flex max-h-96 flex-col gap-2 overflow-y-auto'
                      role='radiogroup'
                      aria-label='Oferta e ngjashme'
                    >
                      {offers.length === 0 && (
                        <Text className='p-3 text-sub text-secondary'>
                          Asnjë ofertë e mëparshme.
                        </Text>
                      )}
                      {offers.map((o) => (
                        <UnstyledButton
                          key={o.id}
                          role='radio'
                          aria-checked={similarId === o.id}
                          onClick={() => setSimilarId(o.id)}
                          className={cx(
                            'flex w-full items-center gap-3 rounded-tile px-3 py-2.5 text-left ring-1 ring-inset transition-colors',
                            similarId === o.id
                              ? 'bg-primary-soft ring-primary'
                              : 'bg-surface ring-line hover:bg-surface-hover',
                          )}
                        >
                          <RadioDot on={similarId === o.id} />
                          <Box className='min-w-0 flex-1'>
                            <Text className='text-sub font-semibold text-default'>
                              {o.number} ·{' '}
                              {o.siteName || o.clientName || 'Pa emër'}
                            </Text>
                            <Text className='text-caption text-secondary'>
                              {o.statusLabel}
                            </Text>
                          </Box>
                          <TagPill
                            label={`${o.typeLabel}${o.roofLabel ? ` · ${o.roofLabel.toLowerCase()}` : ''}`}
                          />
                        </UnstyledButton>
                      ))}
                    </Box>
                  </Box>
                )}

                {start !== 'SIMILAR' && (
                  <Box className='mt-4 grid gap-3 sm:grid-cols-3'>
                    <Select
                      label='Lloji i projektit'
                      data={TYPES}
                      value={type}
                      disabled={start === 'PROJECT' && projectId !== null}
                      allowDeselect={false}
                      onChange={(v) => {
                        setType((v as ProjectKind) ?? 'KULM');
                        if (v === 'TOKE') setRoof(null);
                      }}
                    />
                    {type === 'KULM' && (
                      <Select
                        label='Lloji i kulmit'
                        data={data.roofTypes.map((r) => ({
                          value: r.key,
                          label: r.label,
                        }))}
                        value={roof}
                        onChange={setRoof}
                        placeholder='Zgjidh'
                      />
                    )}
                    <NumberInput
                      label='Numri i paneleve'
                      description={
                        fromSketch ? 'copë, nga skica e vizitës' : 'copë'
                      }
                      value={panels}
                      min={1}
                      max={200000}
                      allowDecimal={false}
                      thousandSeparator=','
                      onChange={(v) => {
                        setPanels(typeof v === 'number' ? v : '');
                        setFromSketch(false);
                      }}
                    />
                  </Box>
                )}

                {start !== 'SIMILAR' && !recipe && (
                  <Callout tone='warning' className='mt-3'>
                    Nuk ka recetë për {typeWord}. E shton inxhinieri kryesor te
                    Kufijtë e rojës › Recetat.
                  </Callout>
                )}
                {start === 'SIMILAR' && similar && (
                  <Text className='mt-3 text-sub text-secondary'>
                    Kopjohen sistemi, artikujt dhe kushtet e {similar.number}.
                    Kostot merren të sotmet; klienti shkruhet sërish.
                  </Text>
                )}

                <Button
                  mt='md'
                  size='md'
                  fullWidth
                  onClick={submit}
                  disabled={!ready}
                  loading={create.isPending}
                  rightSection={<IconChevronRight size={18} />}
                >
                  Hap ofertën
                </Button>
              </OfferPart>

              {PARTS.slice(1).map((p) => (
                <Card key={p.key} padding='sm' className='opacity-80'>
                  <Group justify='space-between' wrap='nowrap'>
                    <Group gap='sm' wrap='nowrap'>
                      <Box className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-sub font-bold text-secondary'>
                        {p.no}
                      </Box>
                      <Box>
                        <Text className='text-sub font-bold text-default'>
                          {p.label}
                        </Text>
                        <Text className='text-caption text-secondary'>
                          {CLOSED_TEXT[p.key]}
                        </Text>
                      </Box>
                    </Group>
                    <TagPill label='Mbushet vetë' />
                  </Group>
                </Card>
              ))}
            </Box>

            <Box className='flex flex-col gap-4'>
              <Card>
                <Text className='text-title font-bold'>
                  Çfarë ndodh pasi e hap
                </Text>
                <Text className='mb-3 text-sub text-secondary'>
                  Oferta e parë del pa shkruar asnjë çmim.
                </Text>
                <Box className='flex flex-col gap-3'>
                  {AFTER.map(([icon, k, v]) => (
                    <Group key={k} gap='sm' wrap='nowrap' align='flex-start'>
                      <IconTile icon={icon} size='sm' tone='primary' />
                      <Box>
                        <Text className='text-sub font-semibold text-default'>
                          {k}
                        </Text>
                        <Text className='text-caption text-secondary'>
                          {k === 'Çmimi'
                            ? `${v} ${fmtBpLimit(data.standardMarginBp)}.`
                            : v}
                        </Text>
                      </Box>
                    </Group>
                  ))}
                </Box>
              </Card>
              <Card muted>
                <Group gap='sm' wrap='nowrap' align='flex-start'>
                  <IconTile icon={IconPhone} size='sm' tone='accent' />
                  <Box>
                    <Text className='text-sub font-bold'>
                      Për një çmim të shpejtë
                    </Text>
                    <Text className='text-sub text-secondary'>
                      Kur klienti pyet në telefon, zgjidh «Nga zero» dhe shkruaj
                      numrin e paneleve. Kostoja, çmimi dhe marzha dalin
                      menjëherë, edhe në telefon.
                    </Text>
                  </Box>
                </Group>
              </Card>
            </Box>
          </Box>
        )}
      </LoadState>
    </Box>
  );
};

export default NewOfferPage;
