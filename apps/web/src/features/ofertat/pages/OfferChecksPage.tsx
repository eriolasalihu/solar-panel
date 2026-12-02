import { Anchor, Box, Group, Tabs, Text } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Callout,
  Card,
  DpPageHeader,
  EmptyState,
  PageLoader,
  TagPill,
} from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type { OfferView } from '../api/ofertat';
import {
  CheckLine,
  OfertatGate,
  Stepper,
  ValueBox,
  VoltageWindow,
} from '../components';
import { useOfferWork, type OfferWork } from '../hooks/useOfferWork';
import { offerPath } from '../routes';
import type { CheckOutcome } from '../shared/ofertat-engine';
import { Q } from '../shared/ofertat-exact';
import { fmtEur, fmtEurPerWp, fmtNum } from '../shared/ofertat-format';

/** Të gjitha kontrollet (8.5): prices and completeness · technical. */
const OfferChecksPage = () => {
  const { id } = useParams();
  return (
    <OfertatGate>
      <Checks id={Number(id)} />
    </OfertatGate>
  );
};

const Checks = ({ id }: { id: number }) => {
  const work = useOfferWork(id);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'teknika' ? 'teknika' : 'cmimi';
  const { view, draft, evaluation, summary } = work;
  if (work.query.isPending) return <PageLoader />;
  if (work.query.isError || !view) {
    return (
      <EmptyState title='Oferta nuk u hap' className='mt-10'>
        {getApiErrorMessage(work.query.error)}
      </EmptyState>
    );
  }
  if (!draft || !evaluation || !summary) return <PageLoader />;
  const s = evaluation.system;
  const count = (fam: string, r: CheckOutcome['result']) =>
    work.checks.filter((c) => fam.includes(c.family) && c.result === r).length;

  return (
    <Box>
      <Anchor
        component={Link}
        to={offerPath(id)}
        className='mb-2 inline-flex items-center gap-1 text-sub'
      >
        <IconArrowLeft size={14} /> {view.offer.number}
      </Anchor>
      <DpPageHeader
        title='Të gjitha kontrollet'
        description={[
          draft.siteName || 'Pa emër',
          `${view.offer.typeLabel}${s.kwp ? ` · ${fmtNum(s.kwp, 2)} kWp` : ''}`,
          `${fmtNum(s.panels)} panele · ${draft.inverters} invertorë`,
          `përgatiti ${view.offer.preparedBy.fullName.split(' ')[0]}`,
        ].join(' · ')}
        action={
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
        }
        className='mb-4'
      />
      {view.version.lockedAt && (
        <Callout tone='info' className='mb-4'>
          Ky version është i mbyllur; kontrollet tregojnë të dhënat e tij.
        </Callout>
      )}
      <Tabs
        value={tab}
        onChange={(v) =>
          setParams(v === 'teknika' ? { tab: 'teknika' } : {}, {
            replace: true,
          })
        }
        keepMounted={false}
      >
        <Tabs.List mb='md'>
          <Tabs.Tab value='cmimi'>Çmimi dhe plotësia</Tabs.Tab>
          <Tabs.Tab value='teknika'>Teknika</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value='cmimi'>
          <Card>
            <Text className='text-sub text-secondary'>
              {count('AB', 'kalon')} kalojnë · {count('AB', 'deshton')}{' '}
              dështojnë · {count('AB', 'mungon')} mungojnë ·{' '}
              {count('AB', 'verejtje')} vërejtje
            </Text>
            <Text className='mt-3 text-label uppercase tracking-label text-secondary'>
              Çmimi dhe fitimi
            </Text>
            {work.checks
              .filter((c) => c.family === 'A')
              .map((c) => (
                <CheckLine key={c.key} check={c} />
              ))}
            {view.can.seeCost && <PassBox work={work} />}
            <Text className='mt-4 text-label uppercase tracking-label text-secondary'>
              Plotësia
            </Text>
            {work.checks
              .filter((c) => c.family === 'B')
              .map((c) => (
                <CheckLine key={c.key} check={c} />
              ))}
          </Card>
        </Tabs.Panel>
        <Tabs.Panel value='teknika'>
          <Technical work={work} view={view} />
        </Tabs.Panel>
      </Tabs>
    </Box>
  );
};

/** "Për të kaluar: çmimi së paku …, ose kosto më e ulët për …". */
const PassBox = ({ work }: { work: OfferWork }) => {
  const p = work.evaluation!.price;
  const wp = work.evaluation!.system.wp;
  if (p.passingPriceCents === null || p.costReductionCents === null) {
    return null;
  }
  const perWp =
    wp && wp.gt(0)
      ? fmtEurPerWp(Q.frac(p.passingPriceCents, 100).div(wp))
      : null;
  return (
    <Callout tone='warning' className='mt-3'>
      Për të kaluar: çmimi së paku {fmtEur(p.passingPriceCents, 2)}
      {perWp ? ` (${perWp})` : ''}, ose kosto më e ulët për{' '}
      {fmtEur(p.costReductionCents, 2)}.
    </Callout>
  );
};

const Technical = ({ work, view }: { work: OfferWork; view: OfferView }) => {
  const d = work.draft!;
  const s = work.evaluation!.system;
  const panel = work.context!.panel;
  const inv = work.context!.inverter;
  const edit = view.can.edit;
  const range = view.options.panelsPerStringRange;
  const tech = work.checks.filter((c) => c.family === 'C');
  const num = (x: Q | null, dp = 1) => (x ? fmtNum(x, dp) : '—');
  const q = (x: unknown) =>
    x === null || x === undefined ? null : Q.of(x as string);
  const n = (x: unknown, dp = 1) => num(q(x), dp);
  const tmin = s.tminC.toNumber();
  const calc: Partial<Record<CheckOutcome['key'], string>> = {
    C2_voc_cold: s.vocModuleCold
      ? `${d.panelsPerString} panele × ${fmtNum(s.vocModuleCold, 2)} V`
      : '',
    C4_current:
      s.stringsPerMppt !== null &&
      panel?.iscA !== null &&
      panel?.iscA !== undefined
        ? `${s.stringsPerMppt} vargje × ${n(panel.iscA, 2)} A × ${fmtNum(Q.of(work.context!.limits.iscSafety), 2)}`
        : '',
    C5_inputs:
      s.stringsPerInverter !== null
        ? `${s.stringsPerInverter} vargje për invertor`
        : '',
  };
  const blocked = tech.some((c) => c.result === 'bllokon');
  const failing = tech.filter(
    (c) => !['kalon', 'pa_kufi'].includes(c.result),
  ).length;

  return (
    <Box className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start'>
      <Box className='flex flex-col gap-4'>
        <Card>
          <Text className='text-title font-bold'>Konfigurimi</Text>
          <Text className='mb-3 text-sub text-secondary'>
            Ndrysho vlerat me butonat. Kontrollet më poshtë llogariten
            menjëherë.
          </Text>
          <Box className='grid gap-3 sm:grid-cols-3'>
            <Stepper
              label='Panele për varg'
              value={d.panelsPerString}
              sub={
                s.maxPanelsPerString !== null
                  ? `më së shumti ${s.maxPanelsPerString} në ${fmtNum(s.tminC, 0)} °C`
                  : undefined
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
            <Stepper
              label='Invertorë'
              value={d.inverters}
              sub={`${num(s.acKw, 0)} kW AC gjithsej`}
              disabled={!edit}
              minusDisabled={d.inverters <= 1}
              onMinus={() =>
                work.update((x) => ({ ...x, inverters: x.inverters - 1 }))
              }
              onPlus={() =>
                work.update((x) => ({ ...x, inverters: x.inverters + 1 }))
              }
            />
            {view.can.temperatures ? (
              <Stepper
                label='Temperatura më e ulët'
                value={`${fmtNum(s.tminC, 0)} °C`}
                sub='e vendos inxhinieri kryesor për vendin'
                onMinus={() =>
                  work.update((x) => ({ ...x, tminC: String(tmin - 1) }))
                }
                onPlus={() =>
                  work.update((x) => ({ ...x, tminC: String(tmin + 1) }))
                }
              />
            ) : (
              <ValueBox
                label='Temperatura më e ulët'
                value={`${fmtNum(s.tminC, 0)} °C`}
              />
            )}
          </Box>
          <Box className='mt-3 grid grid-cols-2 gap-3 md:grid-cols-4'>
            <ValueBox label='Vargje' value={fmtNum(d.strings)} />
            <ValueBox label='Panele gjithsej' value={fmtNum(s.panels)} />
            <ValueBox label='Fuqia DC' value={`${num(s.kwp, 2)} kWp`} />
            <ValueBox label='Raporti DC/AC' value={num(s.dcac, 2)} />
          </Box>
        </Card>

        {inv?.mpptMinV !== null &&
          inv?.mpptMaxV !== null &&
          inv?.vdcMaxV !== null &&
          inv && (
            <Card>
              <Text className='text-title font-bold'>
                Dritarja e tensionit të vargut
              </Text>
              <Text className='mb-3 text-sub text-secondary'>
                Tre tensione vendosin sa panele mban një varg: më i ulëti në
                punë, më i larti në punë dhe tensioni pa ngarkesë në të ftohtë.
              </Text>
              <VoltageWindow
                mpptMin={Q.of(inv.mpptMinV).toNumber()}
                mpptMax={Q.of(inv.mpptMaxV).toNumber()}
                vdcMax={Q.of(inv.vdcMaxV).toNumber()}
                markers={[
                  s.vocStringCold && {
                    label: `Voc në të ftohtë · ${fmtNum(s.vocStringCold, 0)} V`,
                    volts: s.vocStringCold.toNumber(),
                  },
                  s.vmpStringHot && {
                    label: `Vmp në ${fmtNum(s.tcellMaxC, 0)} °C · ${fmtNum(s.vmpStringHot, 0)} V`,
                    volts: s.vmpStringHot.toNumber(),
                  },
                  s.vmpStringCold && {
                    label: `Vmp në të ftohtë · ${fmtNum(s.vmpStringCold, 0)} V`,
                    volts: s.vmpStringCold.toNumber(),
                  },
                ].filter((m): m is { label: string; volts: number } =>
                  Boolean(m),
                )}
              />
            </Card>
          )}

        <Card>
          <Text className='text-title font-bold'>Kontrollet teknike</Text>
          <Text className='mb-2 text-sub text-secondary'>
            Kufijtë i vendos inxhinieri kryesor. Kontrollet që bllokojnë nuk
            miratohen: projekti duhet rregulluar.
          </Text>
          {tech.map((c) => (
            <CheckLine
              key={c.key}
              check={c}
              extra={
                calc[c.key] ? (
                  <Text className='text-caption text-secondary'>
                    {calc[c.key]}
                  </Text>
                ) : undefined
              }
            />
          ))}
          <Callout
            tone={blocked ? 'danger' : failing ? 'warning' : 'success'}
            className='mt-3'
          >
            {blocked
              ? 'Projekti është i bllokuar. Një kontroll bllokues dështon. Oferta nuk dërgohet derisa të rregullohet.'
              : failing
                ? `${failing} kontrolle jashtë kufirit. Oferta kërkon arsyetim teknik dhe miratim.`
                : `Të ${tech.length} kontrollet teknike kalojnë.`}
          </Callout>
        </Card>
      </Box>

      <Box className='flex flex-col gap-4'>
        <Card>
          <Text className='text-title font-bold'>Pajisjet</Text>
          <Text className='mb-2 text-sub text-secondary'>
            Vlerat vijnë nga fletët teknike në katalogun e produkteve.
          </Text>
          <Text className='mt-2 text-label uppercase tracking-label text-secondary'>
            Paneli
          </Text>
          {panel ? (
            <SpecRows
              rows={[
                ['Fuqia', `${n(panel.pmaxW, 0)} W`],
                ['Voc', `${n(panel.vocV)} V`],
                ['Vmp', `${n(panel.vmpV)} V`],
                ['Isc', `${n(panel.iscA, 2)} A`],
                ['Koeficienti i Voc', `${n(panel.betaVocPctC, 2)}%/°C`],
                ['Koeficienti i fuqisë', `${n(panel.gammaPmaxPctC, 2)}%/°C`],
              ]}
            />
          ) : (
            <Text className='text-sub text-secondary'>—</Text>
          )}
          <Text className='mt-3 text-label uppercase tracking-label text-secondary'>
            Invertori
          </Text>
          {inv ? (
            <SpecRows
              rows={[
                ['Fuqia AC', `${n(inv.pacKw, 0)} kW`],
                ['Tensioni maksimal DC', `${n(inv.vdcMaxV, 0)} V`],
                [
                  'Dritarja MPPT',
                  `${n(inv.mpptMinV, 0)} deri ${n(inv.mpptMaxV, 0)} V`,
                ],
                [
                  'MPPT dhe hyrje',
                  `${inv.mpptCount ?? '—'} MPPT · ${inv.mpptCount && inv.inputsPerMppt ? inv.mpptCount * inv.inputsPerMppt : '—'} hyrje`,
                ],
                ['Rryma më e lartë për MPPT', `${n(inv.imaxPerMpptA, 0)} A`],
              ]}
            />
          ) : (
            <Text className='text-sub text-secondary'>—</Text>
          )}
          <Text className='mt-3 text-caption text-secondary'>
            Pa fletë teknike, kontrolli del Mungon dhe oferta kërkon miratim.
          </Text>
        </Card>
        <Card>
          <Text className='text-title font-bold'>Vendi dhe kyçja</Text>
          <SpecRows
            rows={[
              [
                'Kulmi',
                view.options.roofTypes.find((r) => r.key === d.roofType)
                  ?.label ?? '—',
              ],
              [
                'Montimi',
                view.options.mountTypes.find((m) => m.key === d.mountType)
                  ?.label ?? '—',
              ],
              [
                'Pëlqimi për kyçje',
                d.gridConsentKw ? `${n(d.gridConsentKw, 0)} kW` : 'mungon',
              ],
              [
                'PVGIS për vendin',
                d.pvgisKwhKwp ? `${n(d.pvgisKwhKwp, 0)} kWh/kWp` : '—',
              ],
              [
                'Temperatura më e lartë e qelizës',
                `${fmtNum(s.tcellMaxC, 0)} °C`,
              ],
            ]}
          />
        </Card>
      </Box>
    </Box>
  );
};

const SpecRows = ({ rows }: { rows: [string, string][] }) => (
  <Box className='divide-y divide-line'>
    {rows.map(([k, v]) => (
      <Group key={k} justify='space-between' className='py-1.5' wrap='nowrap'>
        <Text className='text-sub text-secondary'>{k}</Text>
        <Text className='text-sub font-semibold tabular-nums'>{v}</Text>
      </Group>
    ))}
  </Box>
);

export default OfferChecksPage;
