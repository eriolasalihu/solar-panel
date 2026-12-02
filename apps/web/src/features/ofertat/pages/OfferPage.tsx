import {
  Anchor,
  Box,
  Button,
  FileButton,
  Group,
  Select,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconBolt,
  IconCheck,
  IconChevronRight,
  IconSolarPanel,
  IconUsers,
  IconCloudCheck,
  IconFileText,
  IconAlertTriangle,
  IconUpload,
} from '@tabler/icons-react';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Callout,
  Card,
  cx,
  DpPageHeader,
  FormModal,
  EmptyState,
  IconTile,
  PageLoader,
  StatusPill,
  TagPill,
} from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { apiFileUrl, getApiErrorMessage } from '@/utils';
import {
  AnswerCard,
  ApprovalLine,
  CostPart,
  OfertatGate,
  OfferPart,
  PartStrip,
  PdfCard,
  PricePart,
  ResultPill,
  SendingCard,
  SendModal,
  StockTag,
  Stepper,
  TermsPart,
  TrailCard,
  ValueBox,
  VersionsCard,
  WhenAcceptedCard,
} from '../components';
import {
  clock,
  DOC_FOR_FIX,
  PARTS,
  ROUTE_LOOKS,
  STATUS_LABELS,
  STATUS_TONES,
  when,
} from '../components/offerText';
import { useOfferWork, type OfferWork } from '../hooks/useOfferWork';
import {
  ofertatApi,
  type OfferDocumentRow,
  type OfferView,
} from '../api/ofertat';
import { useCreatePdf, useOfertatMe, useUploadOfferDocument } from '../queries';
import { checksPath, OFERTAT_PATHS } from '../routes';
import {
  TECH_CHIP_LABELS,
  type CheckKey,
  type Fix,
} from '../shared/ofertat-engine';
import { Q } from '../shared/ofertat-exact';
import {
  fmtDate,
  fmtEur,
  fmtEurPerWp,
  fmtNum,
  fmtShare,
} from '../shared/ofertat-format';
import { stockPill } from '../shared/ofertat-offer';

/** Ofertë e re · faqja e punës (8.3). */
const OfferPage = () => {
  const { id } = useParams();
  return (
    <OfertatGate>
      <OfferWorkPage id={Number(id)} />
    </OfertatGate>
  );
};

const OfferWorkPage = ({ id }: { id: number }) => {
  const work = useOfferWork(id);
  const { view, draft, evaluation } = work;
  if (work.query.isPending) return <PageLoader />;
  if (work.query.isError || !view) {
    return (
      <EmptyState title='Oferta nuk u hap' className='mt-10'>
        {getApiErrorMessage(work.query.error)}
      </EmptyState>
    );
  }
  if (!draft || !evaluation) return <PageLoader />;
  return <Loaded work={work} view={view} />;
};

const Loaded = ({ work, view }: { work: OfferWork; view: OfferView }) => {
  const { draft, evaluation, summary, open } = work;
  const notify = useNotification();
  const upload = useUploadOfferDocument();
  const uploadKind = useRef<OfferDocumentRow['kind']>('STATICS_REPORT');
  const resetFile = useRef<() => void>(null);
  const fileButton = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState('3');
  if (!draft || !evaluation || !summary) return null;
  const seeCost = view.can.seeCost;
  const status = work.status ?? view.offer.status;
  // After writing (sent, approved, at the client…): three tabs (8.9).
  const after = !['DRAFT', 'E_KTHYER'].includes(view.offer.status);

  const pickFile = (kind: OfferDocumentRow['kind']) => {
    uploadKind.current = kind;
    fileButton.current?.click();
  };
  const onFile = (file: File | null) => {
    if (!file) return;
    upload.mutate(
      { id: view.offer.id, kind: uploadKind.current, file },
      { onSuccess: (doc) => work.addDocument(doc) },
    );
    resetFile.current?.();
  };

  const applyFix = (fix: Fix) => {
    switch (fix.kind) {
      case 'set_price':
        work.update((d) => ({ ...d, typedPriceCents: Number(fix.value) }));
        break;
      case 'set_inverters':
        work.update((d) => ({ ...d, inverters: Number(fix.value) }));
        break;
      case 'set_panels_per_string':
        work.update((d) => {
          const pps = Number(fix.value);
          const panels = d.strings * d.panelsPerString;
          return {
            ...d,
            panelsPerString: pps,
            strings: Math.max(1, Math.floor(panels / pps)),
          };
        });
        break;
      case 'reset_qty': {
        const keys = String(fix.value).split(',');
        work.update((d) => ({
          ...d,
          lines: d.lines.map((l) =>
            keys.includes(l.key) ? { ...l, qtyHand: null } : l,
          ),
        }));
        break;
      }
      case 'update_cost': {
        const keys = String(fix.value).split(',').filter(Boolean);
        const newer = keys.filter((k) => {
          const cur = view.currentCosts[k];
          const line = draft.lines.find((l) => l.key === k);
          return cur && (!line?.costDate || cur.costDate > line.costDate);
        });
        if (!newer.length) {
          notify.error(
            'Katalogu nuk ka kosto më të re për këtë artikull. Shtoje te Kufijtë e rojës › Katalogu.',
          );
          break;
        }
        work.update((d) => ({
          ...d,
          lines: d.lines.map((l) =>
            newer.includes(l.key) ? { ...l, ...view.currentCosts[l.key] } : l,
          ),
        }));
        break;
      }
      case 'upload_document': {
        const kind =
          DOC_FOR_FIX[String(fix.value) as keyof typeof DOC_FOR_FIX] ?? 'OTHER';
        pickFile(kind);
        break;
      }
    }
  };
  const fixAllowed = (fix: Fix) =>
    view.can.edit &&
    (view.can.price || !['set_price', 'update_cost'].includes(fix.kind));

  // A part is ticked when none of its checks is open.
  const partOf = (key: CheckKey) =>
    key.startsWith('C') || key === 'B3_documents'
      ? key === 'B3_documents'
        ? 'projekti'
        : 'sistemi'
      : key === 'A7_advance' || key === 'A8_validity'
        ? 'kushtet'
        : [
              'A5_full_cost',
              'A6_cost_age',
              'A9_reserve',
              'B1_cost_groups',
              'B2_quantities',
            ].includes(key)
          ? 'kostot'
          : 'cmimi';
  const openParts = new Set(
    open.filter((c) => c.result !== 'verejtje').map((c) => partOf(c.key)),
  );
  const parts = PARTS.filter((p) => p.key !== 'cmimi' || seeCost);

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
        title={
          status === 'DRAFT' && view.version.versionNo === 1
            ? 'Ofertë e re'
            : `Oferta ${view.offer.number}`
        }
        aside={
          view.recipe?.isDemo ? (
            <TagPill label='Të dhëna demo' tone='warning' />
          ) : undefined
        }
        description={
          <Group gap='xs' component='span'>
            <span>
              {view.offer.number} · v{view.version.versionNo} ·{' '}
              {STATUS_LABELS[status].toLowerCase()}
            </span>
            <SaveNote work={work} />
          </Group>
        }
        action={
          <StatusPill
            look={{
              label: STATUS_LABELS[status],
              tone: STATUS_TONES[status],
              icon: IconFileText,
            }}
          />
        }
        className='mb-4'
      />

      {after && (
        <Tabs value={tab} onChange={(t) => setTab(t ?? '3')} className='mb-4'>
          <Tabs.List>
            <Tabs.Tab value='1'>1 · Projekti teknik</Tabs.Tab>
            <Tabs.Tab value='2'>2 · Artikujt dhe çmimi</Tabs.Tab>
            <Tabs.Tab value='3'>3 · Miratimi dhe dërgimi</Tabs.Tab>
          </Tabs.List>
        </Tabs>
      )}

      {after && tab === '3' ? (
        <Box className='flex flex-col gap-4'>
          <ApprovalLine view={view} />
          <Box className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start'>
            <Box className='flex min-w-0 flex-col gap-4'>
              <PdfCard view={view} />
              <VersionsCard view={view} />
              <TrailCard view={view} />
            </Box>
            <Box className='flex flex-col gap-4'>
              <SendingCard view={view} />
              <AnswerCard view={view} />
              <WhenAcceptedCard />
            </Box>
          </Box>
        </Box>
      ) : (
        <>
          {!after && (
            <Box className='sticky top-0 z-10 -mx-1 mb-4 bg-canvas px-1 py-2'>
              <PartStrip
                items={parts.map((p) => ({
                  ...p,
                  state: openParts.has(p.key) ? 'open' : 'done',
                  href: `#${p.key}`,
                }))}
              />
            </Box>
          )}

          {view.workflow.returned && (
            <Callout
              tone='warning'
              title='E kthyer për ndryshim'
              className='mb-4'
            >
              {view.workflow.returned.by.split(' ')[0]} e ktheu
              {view.workflow.returned.versionNo
                ? ` v${view.workflow.returned.versionNo}`
                : ''}
              {view.workflow.returned.at
                ? ` ${when(view.workflow.returned.at)}`
                : ''}
              .
              {view.workflow.returned.comment
                ? ` Komenti: «${view.workflow.returned.comment}»`
                : ''}{' '}
              Ndrysho ofertën dhe dërgoje përsëri për miratim.
            </Callout>
          )}

          {!view.can.edit && !after && (
            <Callout tone='info' className='mb-4'>
              {view.version.lockedAt
                ? 'Ky version është i mbyllur. Nuk ndryshon më.'
                : 'Këtë ofertë e shikon, por nuk e ndryshon.'}
            </Callout>
          )}

          <FileButton
            onChange={onFile}
            resetRef={resetFile}
            accept='application/pdf,image/*,.doc,.docx,.xls,.xlsx'
          >
            {(props) => (
              <button
                {...props}
                ref={fileButton}
                type='button'
                className='hidden'
                aria-hidden
                tabIndex={-1}
              />
            )}
          </FileButton>

          <Box className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start'>
            <Box className='flex min-w-0 flex-col gap-4'>
              {(!after || tab === '1') && (
                <>
                  <ProjectPart
                    work={work}
                    view={view}
                    onUpload={pickFile}
                    uploading={upload.isPending}
                  />
                  <SystemPart work={work} view={view} onFix={applyFix} />
                </>
              )}
              {(!after || tab === '2') && (
                <>
                  <CostPart work={work} view={view} />
                  {seeCost && <PricePart work={work} view={view} />}
                  <TermsPart work={work} view={view} />
                </>
              )}
            </Box>

            <Box className='flex flex-col gap-4 lg:sticky lg:top-14'>
              {seeCost && <PriceCard work={work} />}
              <Card>
                <Group justify='space-between'>
                  <Text className='text-title font-bold'>Roja e ofertës</Text>
                  <TagPill
                    label={`${summary.pass} nga ${summary.total} kalojnë`}
                    tone={
                      summary.route === 'shkalla_0'
                        ? 'success'
                        : summary.route === 'bllokuar'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                </Group>
                <RouteBox work={work} view={view} />
                <Box mt='xs'>
                  {open.map((c) => (
                    <RojaRow
                      key={c.key}
                      check={c}
                      seeCost={seeCost}
                      onFix={applyFix}
                      allowed={fixAllowed}
                    />
                  ))}
                </Box>
                {!after && <RojaButtons work={work} view={view} />}
                <Anchor
                  component={Link}
                  to={checksPath(view.offer.id)}
                  className='mt-3 flex items-center justify-center gap-1 text-sub font-semibold'
                >
                  Shiko të {summary.total} kontrollet
                  <IconChevronRight size={16} />
                </Anchor>
              </Card>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
};

const RojaRow = ({
  check,
  seeCost,
  onFix,
  allowed,
}: {
  check: OfferWork['open'][number];
  seeCost: boolean;
  onFix: (f: Fix) => void;
  allowed: (f: Fix) => boolean;
}) => (
  <Box className='border-t border-line py-3'>
    <Group gap='xs' wrap='nowrap' align='flex-start'>
      <ResultPill result={check.result} />
      <Text className='text-sub text-default'>
        {(seeCost || !check.key.startsWith('A')) && check.message
          ? check.message
          : check.title}
      </Text>
    </Group>
    {check.fix && allowed(check.fix) && (
      <Button
        size='xs'
        variant='light'
        mt={8}
        onClick={() => onFix(check.fix!)}
      >
        {check.fix.label}
      </Button>
    )}
  </Box>
);

/** "ruhet vetë, e fundit në 12:54" (7.2). */
const SaveNote = ({ work }: { work: OfferWork }) => {
  const s = work.save;
  if (!work.view?.can.edit) return null;
  if (s.state === 'error') {
    return (
      <span className='inline-flex items-center gap-1 text-danger-fg'>
        <IconAlertTriangle size={14} /> Nuk u ruajt: {s.message}{' '}
        <Anchor
          component='button'
          type='button'
          className='text-sub'
          onClick={
            s.message.includes('Rifresko')
              ? () => window.location.reload()
              : work.retry
          }
        >
          {s.message.includes('Rifresko') ? 'Rifresko' : 'Provo përsëri'}
        </Anchor>
      </span>
    );
  }
  return (
    <span className='inline-flex items-center gap-1 text-secondary'>
      <IconCloudCheck size={14} />
      {s.state === 'saving'
        ? 'duke ruajtur…'
        : `ruhet vetë${s.at ? `, e fundit në ${clock(s.at)}` : ''}`}
    </span>
  );
};

/** The route of the guard and what it means (8.3, right column). */
const RouteBox = ({ work, view }: { work: OfferWork; view: OfferView }) => {
  const { me } = useOfertatMe();
  const summary = work.summary!;
  const look = ROUTE_LOOKS[summary.route];
  const author = view.offer.preparedBy.id;
  const others = view.owners.filter((o) => o.id !== author);
  const first = (n: string) => n.split(' ')[0];
  let who = '';
  if (summary.route === 'shkalla_1') {
    who =
      me.user.id === author &&
      view.owners.some((o) => o.id === author) &&
      others[0]
        ? `Vendos ${first(others[0].fullName)}, sepse ti je autori i ofertës.`
        : others.length
          ? `Vendos një pronar: ${others.map((o) => first(o.fullName)).join(' ose ')}.`
          : 'Vendos një pronar.';
  }
  if (summary.route === 'shkalla_2') {
    const limit = view.context.limits.valueLevel2Cents;
    who = `Marzha është nën dysheme ose vlera kalon ${limit !== null ? fmtEur(limit, 0) : 'kufirin'}.`;
  }
  const approval =
    summary.route === 'shkalla_1' || summary.route === 'shkalla_2';
  return (
    <Callout
      tone={look.tone}
      icon={approval ? IconUsers : look.icon}
      className='mt-3'
      title={look.title}
    >
      {who}
    </Callout>
  );
};

/** "Dërgo për miratim" / "Krijo ofertën PDF" and the PDF preview (8.3). */
const RojaButtons = ({ work, view }: { work: OfferWork; view: OfferView }) => {
  const notify = useNotification();
  const createPdf = useCreatePdf(view.offer.id);
  const [sending, setSending] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const route = work.summary!.route;
  const can = view.workflow.can;
  const broken = work.save.state === 'error';
  // What is typed goes to the server first: the owner judges what was saved.
  const saved = async () => {
    if (await work.saveNow()) return true;
    notify.error('Oferta nuk u ruajt. Provo përsëri para se të vazhdosh.');
    return false;
  };
  const preview = async () => {
    // Opened now, filled after: a window opened later is blocked as a pop-up.
    const tab = window.open('', '_blank');
    setPreviewing(true);
    try {
      if (!(await saved())) {
        tab?.close();
        return;
      }
      const url = await ofertatApi.previewPdf(view.offer.id);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (error) {
      tab?.close();
      notify.error(getApiErrorMessage(error));
    } finally {
      setPreviewing(false);
    }
  };
  return (
    <Box mt='md' className='flex flex-col gap-2'>
      {route === 'shkalla_0' && can.createPdf && (
        <Button
          size='md'
          fullWidth
          disabled={broken}
          loading={createPdf.isPending}
          onClick={() =>
            void saved().then((ok) => ok && createPdf.mutate(view.version.id))
          }
        >
          Krijo ofertën PDF
        </Button>
      )}
      {(route === 'shkalla_1' || route === 'shkalla_2') && can.send && (
        <Button
          size='md'
          fullWidth
          disabled={broken}
          onClick={() => void saved().then((ok) => ok && setSending(true))}
        >
          Dërgo për miratim
        </Button>
      )}
      {route === 'bllokuar' && (
        <Text className='text-center text-sub text-danger-fg'>
          E bllokuar: askush nuk e miraton. Ndreqe kontrollin që bllokon.
        </Text>
      )}
      <Button
        size='md'
        variant='default'
        fullWidth
        loading={previewing}
        onClick={() => void preview()}
        leftSection={<IconFileText size={16} />}
      >
        Shiko si del PDF-ja
      </Button>
      {sending && (
        <SendModal
          opened
          onClose={() => setSending(false)}
          work={work}
          view={view}
        />
      )}
    </Box>
  );
};

const PriceCard = ({ work }: { work: OfferWork }) => {
  const e = work.evaluation!;
  const p = e.price;
  const costShare =
    p.priceCents > 0
      ? Math.min(1, Math.max(0, e.cost.costCents / p.priceCents))
      : 1;
  return (
    <Box className='rounded-card bg-navy p-5 text-on-navy shadow-card'>
      <Text className='text-caption text-navy-muted'>
        Çmimi i ofertës, pa TVSH
      </Text>
      <Text className='text-kpi font-extrabold tabular-nums text-on-primary'>
        {fmtEur(p.priceCents, 0)}
      </Text>
      <Text className='text-sub text-navy-muted'>
        {p.pricePerWp ? fmtEurPerWp(p.pricePerWp) : '—'} ·{' '}
        {e.system.kwp ? fmtNum(e.system.kwp, 2) : '—'} kWp
      </Text>
      <Box className='mt-4 flex h-2.5 overflow-hidden rounded-full bg-navy-hover'>
        <Box
          className='h-full bg-info-solid'
          style={{ width: `${costShare * 100}%` }}
        />
        <Box
          className='h-full bg-success-solid'
          style={{ width: `${(1 - costShare) * 100}%` }}
        />
      </Box>
      <Group justify='space-between' mt={6}>
        <span className='inline-flex items-center gap-1.5 text-caption text-navy-muted'>
          <span className='h-2.5 w-2.5 rounded-[3px] bg-info-solid' />
          kostoja
        </span>
        <span className='inline-flex items-center gap-1.5 text-caption text-navy-muted'>
          <span className='h-2.5 w-2.5 rounded-[3px] bg-success-solid' />
          fitimi
        </span>
      </Group>
      <Box className='mt-3 grid grid-cols-3 gap-2'>
        {[
          ['Marzha', p.margin ? fmtShare(p.margin) : '—'],
          ['Fitimi', fmtEur(p.profitCents, 0)],
          ['Kostoja', fmtEur(e.cost.costCents, 0)],
        ].map(([label, value]) => (
          <Box key={label}>
            <Text className='text-caption text-navy-muted'>{label}</Text>
            <Text className='text-sub font-bold tabular-nums text-on-primary'>
              {value}
            </Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

/** Part 1 "Projekti": who, where, how it started, the documents. */
const ProjectPart = ({
  work,
  view,
  onUpload,
  uploading,
}: {
  work: OfferWork;
  view: OfferView;
  onUpload: (kind: OfferDocumentRow['kind']) => void;
  uploading: boolean;
}) => {
  const draft = work.draft!;
  const [editing, setEditing] = useState(false);
  const roof = view.options.roofTypes.find(
    (r) => r.key === draft.roofType,
  )?.label;
  const mount = view.options.mountTypes.find(
    (m) => m.key === draft.mountType,
  )?.label;
  const started = [
    draft.clientName,
    draft.municipality,
    view.offer.startText +
      (view.offer.project?.visitDate
        ? `, vizita më ${fmtDate(view.offer.project.visitDate, false)}`
        : '') +
      (view.offer.copiedFrom ? ` ${view.offer.copiedFrom.number}` : ''),
  ].filter(Boolean);
  const wanted = view.context.limits.requiredDocuments;
  const docKinds: OfferDocumentRow['kind'][] = [
    'STATICS_REPORT',
    'GRID_CONSENT',
    'SOIL_STUDY',
  ];
  const kindKey = {
    STATICS_REPORT: 'statics_report',
    GRID_CONSENT: 'grid_consent',
    SOIL_STUDY: 'soil_study',
  } as const;
  return (
    <OfferPart
      id='projekti'
      no={1}
      title={draft.siteName || 'Pa emër ende'}
      description={started.join(' · ')}
      action={
        view.can.edit && (
          <Button size='xs' variant='default' onClick={() => setEditing(true)}>
            Ndrysho
          </Button>
        )
      }
    >
      <Group gap='xs'>
        <TagPill label={view.offer.typeLabel} tone='info' />
        {roof && <TagPill label={roof} />}
        {mount && <TagPill label={mount} />}
        {draft.gridConsentKw ? (
          <TagPill
            label={`Pëlqimi për kyçje ${fmtNum(Q.of(draft.gridConsentKw), 0)} kW`}
            tone='success'
          />
        ) : (
          <TagPill label='Pëlqimi për kyçje mungon' tone='warning' />
        )}
        {view.offer.project && <TagPill label={view.offer.project.code} />}
      </Group>
      <Box className='mt-3 grid gap-2 sm:grid-cols-2'>
        {docKinds
          .filter((k) => k !== 'SOIL_STUDY' || wanted.includes('soil_study'))
          .map((k) => {
            const docs = work.documents.filter((d) => d.kind === k);
            const needed = wanted.includes(kindKey[k as keyof typeof kindKey]);
            return (
              <Group
                key={k}
                justify='space-between'
                className='rounded-tile bg-surface-muted px-3 py-2'
                wrap='nowrap'
              >
                <Box>
                  <Text className='text-sub font-semibold'>
                    {
                      {
                        STATICS_REPORT: 'Raporti statik i kulmit',
                        GRID_CONSENT: 'Pëlqimi për kyçje',
                        SOIL_STUDY: 'Studimi gjeoteknik',
                        OTHER: '',
                        OFFER_PDF: '',
                      }[k]
                    }
                  </Text>
                  {docs.length ? (
                    docs.map((d) => (
                      <Anchor
                        key={d.id}
                        href={apiFileUrl(d.url)}
                        target='_blank'
                        rel='noreferrer'
                        className='block text-caption'
                      >
                        {d.name} · ngarkuar{' '}
                        {fmtDate(d.createdAt.slice(0, 10), false)}
                      </Anchor>
                    ))
                  ) : (
                    <Text
                      className={cx(
                        'text-caption',
                        needed ? 'text-warning-fg' : 'text-secondary',
                      )}
                    >
                      {needed ? 'mungon' : 'nuk kërkohet'}
                    </Text>
                  )}
                </Box>
                {view.can.edit && (
                  <Button
                    size='xs'
                    variant='light'
                    leftSection={<IconUpload size={14} />}
                    loading={uploading}
                    onClick={() => onUpload(k)}
                  >
                    Ngarko
                  </Button>
                )}
              </Group>
            );
          })}
      </Box>
      <ProjectModal
        opened={editing}
        onClose={() => setEditing(false)}
        work={work}
        view={view}
      />
    </OfferPart>
  );
};

const ProjectModal = ({
  opened,
  onClose,
  work,
  view,
}: {
  opened: boolean;
  onClose: () => void;
  work: OfferWork;
  view: OfferView;
}) => {
  const d = work.draft!;
  const [f, setF] = useState(() => ({
    clientName: d.clientName,
    siteName: d.siteName,
    municipality: d.municipality ?? '',
    roofType: d.roofType,
    mountType: d.mountType,
    gridConsentKw: d.gridConsentKw ?? '',
    pvgisKwhKwp: d.pvgisKwhKwp ?? '',
    promisedKwhKwp: d.promisedKwhKwp ?? '',
  }));
  const [openedFor, setOpenedFor] = useState(false);
  if (opened && !openedFor) {
    setOpenedFor(true);
    setF({
      clientName: d.clientName,
      siteName: d.siteName,
      municipality: d.municipality ?? '',
      roofType: d.roofType,
      mountType: d.mountType,
      gridConsentKw: d.gridConsentKw ?? '',
      pvgisKwhKwp: d.pvgisKwhKwp ?? '',
      promisedKwhKwp: d.promisedKwhKwp ?? '',
    });
  }
  if (!opened && openedFor) setOpenedFor(false);
  const num = (t: string) => t.trim().replace(',', '.') || null;
  const bad = [f.gridConsentKw, f.pvgisKwhKwp, f.promisedKwhKwp].some(
    (t) => t.trim() && !/^\d+([.,]\d+)?$/.test(t.trim()),
  );
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Projekti'
      size='md'
      submitLabel='Ruaj'
      disabled={bad}
      summary='Lloji i projektit nuk ndryshon pasi oferta hapet.'
      onSubmit={(e) => {
        e.preventDefault();
        work.update((x) => ({
          ...x,
          clientName: f.clientName.trim(),
          siteName: f.siteName.trim(),
          municipality: f.municipality.trim() || null,
          roofType: x.projectType === 'kulm' ? f.roofType : null,
          mountType: f.mountType,
          gridConsentKw: num(f.gridConsentKw),
          pvgisKwhKwp: num(f.pvgisKwhKwp),
          promisedKwhKwp: num(f.promisedKwhKwp),
        }));
        onClose();
      }}
    >
      <TextInput
        label='Klienti'
        value={f.clientName}
        onChange={(e) => setF({ ...f, clientName: e.currentTarget.value })}
        data-autofocus
      />
      <TextInput
        label='Vendi / objekti'
        value={f.siteName}
        onChange={(e) => setF({ ...f, siteName: e.currentTarget.value })}
        mt='sm'
      />
      <TextInput
        label='Komuna'
        value={f.municipality}
        onChange={(e) => setF({ ...f, municipality: e.currentTarget.value })}
        mt='sm'
      />
      {d.projectType === 'kulm' && (
        <Select
          label='Lloji i kulmit'
          data={view.options.roofTypes.map((r) => ({
            value: r.key,
            label: r.label,
          }))}
          value={f.roofType}
          onChange={(v) => setF({ ...f, roofType: v })}
          mt='sm'
        />
      )}
      <Select
        label='Lloji i montimit'
        data={view.options.mountTypes.map((m) => ({
          value: m.key,
          label: m.label,
        }))}
        value={f.mountType}
        onChange={(v) => setF({ ...f, mountType: v })}
        mt='sm'
        clearable
      />
      <TextInput
        label='Pëlqimi për kyçje (kW)'
        value={f.gridConsentKw}
        inputMode='decimal'
        onChange={(e) => setF({ ...f, gridConsentKw: e.currentTarget.value })}
        mt='sm'
      />
      <Group grow mt='sm'>
        <TextInput
          label='PVGIS (kWh/kWp)'
          value={f.pvgisKwhKwp}
          inputMode='decimal'
          onChange={(e) => setF({ ...f, pvgisKwhKwp: e.currentTarget.value })}
        />
        <TextInput
          label='Prodhimi i premtuar (kWh/kWp)'
          value={f.promisedKwhKwp}
          inputMode='decimal'
          onChange={(e) =>
            setF({ ...f, promisedKwhKwp: e.currentTarget.value })
          }
        />
      </Group>
    </FormModal>
  );
};

/** Part 2 "Sistemi" (8.3). */
const SystemPart = ({
  work,
  view,
  onFix,
}: {
  work: OfferWork;
  view: OfferView;
  onFix: (f: Fix) => void;
}) => {
  const d = work.draft!;
  const e = work.evaluation!;
  const s = e.system;
  const edit = view.can.edit;
  const range = view.options.panelsPerStringRange;
  const l = work.context!.limits;
  const panelLine = d.lines.find((x) => x.productId === d.panelProductId);
  const inverterLine = d.lines.find((x) => x.productId === d.inverterProductId);
  const qtyOf = (key?: string) =>
    e.cost.lines.find((x) => x.key === key)?.qty ?? null;
  const pill = (pid: number | null, key?: string) =>
    pid
      ? stockPill(
          { productId: pid, leadTimeWeeks: null },
          qtyOf(key),
          view.stock[pid],
        )
      : null;
  const n2 = (x: Q | null, dp = 2) => (x ? fmtNum(x, dp) : '—');
  const panel = work.context!.panel;
  const inv = work.context!.inverter;
  const chips = (Object.keys(TECH_CHIP_LABELS) as CheckKey[])
    .map((k) => work.checks.find((c) => c.key === k))
    .filter((c) => c !== undefined);

  const setProduct = (kind: 'panel' | 'inverter', id: string | null) => {
    if (!id) return;
    const pid = Number(id);
    work.update((x) => {
      const old = kind === 'panel' ? x.panelProductId : x.inverterProductId;
      return {
        ...x,
        [kind === 'panel' ? 'panelProductId' : 'inverterProductId']: pid,
        // The line of the product follows the choice (its cost stays to update).
        lines: x.lines.map((line) =>
          line.productId === old && old !== null
            ? {
                ...line,
                productId: pid,
                label:
                  (kind === 'panel'
                    ? view.options.panels
                    : view.options.inverters
                  ).find((p) => p.id === pid)?.name ?? line.label,
                unitCostCents: null,
                costSource: null,
                costDate: null,
              }
            : line,
        ),
      };
    });
  };

  return (
    <OfferPart
      id='sistemi'
      no={2}
      title='Sistemi'
      description='Ndrysho numrin e paneleve. Gjithçka tjetër llogaritet vetë.'
    >
      <Box className='grid gap-3 sm:grid-cols-2'>
        <Stepper
          label='Panele'
          value={fmtNum(s.panels)}
          sub={`${d.strings} vargje${d.sketchPanelCount ? ` · skica e vizitës: ${fmtNum(d.sketchPanelCount)}` : ''}`}
          disabled={!edit}
          minusDisabled={d.strings <= 1}
          onMinus={() => work.update((x) => ({ ...x, strings: x.strings - 1 }))}
          onPlus={() => work.update((x) => ({ ...x, strings: x.strings + 1 }))}
        />
        <Stepper
          label='Panele për varg'
          value={d.panelsPerString}
          sub={
            s.maxPanelsPerString !== null
              ? `më së shumti ${s.maxPanelsPerString} në ${fmtNum(s.tminC, 0)} °C`
              : 'mungon fleta teknike'
          }
          disabled={!edit}
          minusDisabled={d.panelsPerString <= range.min}
          plusDisabled={d.panelsPerString >= range.max}
          onMinus={() =>
            work.update((x) => ({
              ...x,
              panelsPerString: x.panelsPerString - 1,
            }))
          }
          onPlus={() =>
            work.update((x) => ({
              ...x,
              panelsPerString: x.panelsPerString + 1,
            }))
          }
        />
        <Box className='sm:col-span-2'>
          <Stepper
            label='Invertorë'
            value={d.inverters}
            sub={
              s.suggestedInverters !== null
                ? `sugjeruar: ${s.suggestedInverters} për DC/AC ${fmtNum(Q.of(l.dcacTarget), 1)}`
                : undefined
            }
            disabled={!edit}
            minusDisabled={d.inverters <= 1}
            onMinus={() =>
              work.update((x) => ({ ...x, inverters: x.inverters - 1 }))
            }
            onPlus={() =>
              work.update((x) => ({ ...x, inverters: x.inverters + 1 }))
            }
          />
        </Box>
      </Box>

      <Box className='mt-3 flex flex-col gap-2'>
        {[
          {
            kind: 'panel' as const,
            options: view.options.panels,
            id: d.panelProductId,
            spec: panel
              ? `Voc ${panel.vocV !== null ? fmtNum(Q.of(panel.vocV), 1) : '—'} V · Isc ${panel.iscA !== null ? fmtNum(Q.of(panel.iscA), 2) : '—'} A`
              : 'pa panel',
            stock: pill(d.panelProductId, panelLine?.key),
          },
          {
            kind: 'inverter' as const,
            options: view.options.inverters,
            id: d.inverterProductId,
            spec: inv
              ? `deri ${inv.vdcMaxV !== null ? fmtNum(Q.of(inv.vdcMaxV), 0) : '—'} V · ${inv.mpptCount && inv.inputsPerMppt ? inv.mpptCount * inv.inputsPerMppt : '—'} hyrje`
              : 'pa invertor',
            stock: pill(d.inverterProductId, inverterLine?.key),
          },
        ].map((row) => {
          const chosen = row.options.find((o) => o.id === row.id);
          return (
            <Box
              key={row.kind}
              className='flex flex-wrap items-center gap-3 rounded-tile bg-surface p-3 ring-1 ring-inset ring-line'
            >
              <IconTile
                icon={row.kind === 'panel' ? IconSolarPanel : IconBolt}
                tone={row.kind === 'panel' ? 'primary' : 'accent'}
                size='md'
              />
              <Box className='min-w-[220px] flex-1'>
                <Text className='text-caption font-semibold text-secondary'>
                  {row.kind === 'panel' ? 'Paneli' : 'Invertori'}
                </Text>
                <Select
                  aria-label={row.kind === 'panel' ? 'Paneli' : 'Invertori'}
                  data={row.options.map((o) => ({
                    value: String(o.id),
                    label: o.name,
                  }))}
                  value={row.id ? String(row.id) : null}
                  onChange={(v) => setProduct(row.kind, v)}
                  disabled={!edit}
                  searchable
                  allowDeselect={false}
                  mt={2}
                />
                <Text className='mt-1 text-caption text-secondary'>
                  {[chosen?.sku, row.spec].filter(Boolean).join(' · ')}
                  {chosen && !chosen.confirmed ? ' · vlerat pa konfirmuar' : ''}
                </Text>
              </Box>
              <StockTag pill={row.stock} long />
            </Box>
          );
        })}
      </Box>

      <Box className='mt-3 grid grid-cols-3 gap-3'>
        <ValueBox label='Fuqia DC' value={`${n2(s.kwp)} kWp`} />
        <ValueBox label='Fuqia AC' value={`${n2(s.acKw, 0)} kW`} />
        <ValueBox label='Raporti DC/AC' value={n2(s.dcac)} />
        <Box className='col-span-3'>
          <ValueBox
            label='Prodhimi në vit'
            value={`${n2(s.yieldMwh, 0)} MWh`}
            note={
              d.pvgisKwhKwp
                ? `nga PVGIS ${fmtNum(Q.of(d.pvgisKwhKwp), 0)} kWh/kWp`
                : undefined
            }
          />
        </Box>
      </Box>

      <Group justify='space-between' mt='md' mb={6}>
        <Text className='text-label uppercase tracking-label text-secondary'>
          Kontrollet teknike
        </Text>
        <Anchor
          component={Link}
          to={checksPath(view.offer.id, 'teknika')}
          className='text-sub font-semibold'
        >
          Shiko llogaritjet
        </Anchor>
      </Group>
      <Group gap='xs'>
        {chips.map((c) => (
          <Tooltip
            key={c.key}
            label={c.message || c.valueText}
            disabled={!c.message && !c.valueText}
            multiline
            w={260}
          >
            <span>
              <TagPill
                label={TECH_CHIP_LABELS[c.key] ?? c.title}
                tone={
                  c.result === 'kalon'
                    ? 'success'
                    : c.result === 'verejtje' || c.result === 'pa_kufi'
                      ? 'warning'
                      : c.result === 'mungon'
                        ? 'neutral'
                        : 'danger'
                }
                icon={c.result === 'kalon' ? IconCheck : undefined}
              />
            </span>
          </Tooltip>
        ))}
      </Group>
      {edit &&
        work.open
          .filter((c) => c.family === 'C' && c.fix)
          .slice(0, 2)
          .map((c) => (
            <Button
              key={c.key}
              size='xs'
              variant='light'
              mt='sm'
              mr='xs'
              onClick={() => onFix(c.fix!)}
            >
              {c.fix!.label}
            </Button>
          ))}
    </OfferPart>
  );
};

export default OfferPage;
