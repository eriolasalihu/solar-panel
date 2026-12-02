import { Box, Button, Checkbox, Select, Text, TextInput } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { Callout, Card, LoadState, Panel } from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type {
  CostGroupInput,
  CostRequirement,
  LimitsView,
} from '../api/ofertat';
import {
  useOfertatLimits,
  useSaveCostGroups,
  useSaveLimits,
  useSaveMountMatrix,
} from '../queries';
import { DOCUMENT_CONDITIONS } from '../shared/ofertat-engine';
import { useLimitDraft } from './limitDraft';
import {
  LimitRowView,
  NumField,
  ReasonModal,
  Table,
  TD,
  TR,
} from '@/features/ofertat/components';

/** The order of the checks table (Teknike / Kufijtë, second tab). */
const CHECK_ORDER = [
  'C1_dcac',
  'C1_dcac_target',
  'C2_voc_cold',
  'C3_mppt',
  'C4_current',
  'C4_isc_safety',
  'C4_bifacial_gain',
  'C5_inputs',
  'C6_grid',
  'C7_yield',
  'C8_mount',
  'B2_quantities',
];

const REQUIREMENT: { value: CostRequirement; label: string }[] = [
  { value: 'DUHET', label: 'Duhet' },
  { value: 'SIPAS_RASTIT', label: 'Sipas rastit' },
  { value: 'JO', label: '–' },
];

/** "Kufijtë e rojës › Plotësia dhe teknika" (8.8). */
const TechnicalLimitsTab = () => {
  const q = useOfertatLimits();
  return (
    <LoadState
      loading={q.isPending}
      error={q.isError ? getApiErrorMessage(q.error) : null}
      empty={null}
    >
      {q.data && <Technical view={q.data} />}
    </LoadState>
  );
};

type GroupDraft = CostGroupInput & { id: string };

const Technical = ({ view }: { view: LimitsView }) => {
  const draft = useLimitDraft(view.rows, view.settings, view.effectLabels);
  const saveLimits = useSaveLimits();
  const saveGroups = useSaveCostGroups();
  const saveMatrix = useSaveMountMatrix();
  const [asking, setAsking] = useState(false);
  const canEdit = view.can.editTechnical;

  const checks = CHECK_ORDER.map((k) =>
    view.rows.find((r) => r.key === k),
  ).filter((r): r is NonNullable<typeof r> => !!r);
  const temps = ['C_tmin', 'C_tcell_max']
    .map((k) => view.rows.find((r) => r.key === k)!)
    .filter(Boolean);

  // Cost groups: the server's, then the edits and the new ones.
  const initialGroups = useMemo<GroupDraft[]>(
    () =>
      view.costGroups.map((g) => ({
        id: g.key,
        key: g.key,
        label: g.label,
        requiredKulm: g.requiredKulm,
        requiredToke: g.requiredToke,
        bucket: g.bucket,
        active: g.active,
      })),
    [view.costGroups],
  );
  const [groups, setGroups] = useState<GroupDraft[] | null>(null);
  const shownGroups = groups ?? initialGroups;
  const changedGroups = shownGroups.filter((g) => {
    const o = initialGroups.find((x) => x.id === g.id);
    return (
      !o ||
      o.label !== g.label ||
      o.requiredKulm !== g.requiredKulm ||
      o.requiredToke !== g.requiredToke
    );
  });
  const setGroup = (id: string, patch: Partial<GroupDraft>) =>
    setGroups(shownGroups.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  // Mount / roof table (C8).
  const allowed = (m: string, r: string) =>
    view.mountMatrix.find((x) => x.mountType === m && x.roofType === r)
      ?.allowed ?? false;
  const [matrix, setMatrix] = useState<Record<string, boolean>>({});
  const matrixChanges = Object.entries(matrix)
    .map(([k, v]) => {
      const [mountType, roofType] = k.split('|') as [string, string];
      return { mountType, roofType, allowed: v };
    })
    .filter((x) => allowed(x.mountType, x.roofType) !== x.allowed);
  const roofMounts = view.settings.mountTypes.filter((m) => !m.ground);

  const docs = draft.setting('requiredDocuments');
  const toggleDoc = (type: 'kulm' | 'toke', kind: string, on: boolean) => {
    const list = docs[type].filter((d) => d !== kind);
    draft.updateSetting('requiredDocuments', {
      ...docs,
      [type]: on ? [...list, kind] : list,
    });
  };

  const lines = [
    ...draft.lines,
    ...changedGroups.map((g) =>
      g.key
        ? `Grupi ${g.label}: kulm ${word(g.requiredKulm)}, tokë ${word(g.requiredToke)}`
        : `Grup i ri: ${g.label}`,
    ),
    ...matrixChanges.map(
      (x) =>
        `${labelOf(view, 'mount', x.mountType)} · ${labelOf(view, 'roof', x.roofType)}: ${x.allowed ? 'përputhet' : 'nuk përputhet'}`,
    ),
  ];
  const dirty = lines.length > 0;
  const saving =
    saveLimits.isPending || saveGroups.isPending || saveMatrix.isPending;
  const reset = () => {
    draft.reset();
    setGroups(null);
    setMatrix({});
  };

  const save = async (reason: string) => {
    if (draft.dirty) {
      await saveLimits.mutateAsync({
        reason,
        rules: draft.rules,
        settings: draft.settings,
      });
    }
    if (changedGroups.length) {
      await saveGroups.mutateAsync({
        reason,
        groups: changedGroups.map((g) => ({
          key: g.key,
          label: g.label.trim(),
          requiredKulm: g.requiredKulm,
          requiredToke: g.requiredToke,
          bucket: g.bucket,
          active: g.active,
        })),
      });
    }
    if (matrixChanges.length) {
      await saveMatrix.mutateAsync({ reason, rows: matrixChanges });
    }
    setAsking(false);
    reset();
  };

  const need = (type: 'requiredKulm' | 'requiredToke') =>
    shownGroups.filter((g) => g[type] === 'DUHET').length;

  return (
    <Box className='flex flex-col gap-5 pb-20'>
      <Callout tone='warning'>
        Këto kontrolle i vendos inxhinieri kryesor. Vlerat janë shembull.
      </Callout>

      <Panel
        title='Kontrollet teknike'
        description='Kontrollet që bllokojnë nuk mund të miratohen nga askush. Të tjerat kërkojnë arsyetim teknik dhe miratim.'
      >
        <Table head={['Kontrolli', 'Kufiri', 'Pasoja', 'Aktiv']} minWidth={760}>
          {checks.map((r) => (
            <LimitRowView
              key={r.key}
              row={r}
              draft={draft}
              canEdit={canEdit}
              canBlock={view.can.editBlocking}
              effectLabels={view.effectLabels}
              columns='one'
            />
          ))}
        </Table>
        {canEdit && !view.can.editBlocking && (
          <Text className='mt-3 text-caption text-secondary'>
            Kalimin mes «Kërkon miratim» dhe «Bllokon» e bën një pronar.
          </Text>
        )}
      </Panel>

      <Panel
        title='Dokumentet para ofertës së prerë'
        description='Kur një dokument mungon, oferta del me kusht të shkruar dhe kërkon miratim.'
      >
        <Table head={['Dokumenti', 'Kulm', 'Tokë']} minWidth={520}>
          {Object.entries(view.documentLabels).map(([kind, label]) => (
            <tr key={kind} className={TR}>
              <td className={TD}>
                <Text className='text-sub font-semibold'>{label}</Text>
                {DOCUMENT_CONDITIONS[
                  kind as keyof typeof DOCUMENT_CONDITIONS
                ] && (
                  <Text className='text-caption text-secondary'>
                    Kushti në ofertë:{' '}
                    {
                      DOCUMENT_CONDITIONS[
                        kind as keyof typeof DOCUMENT_CONDITIONS
                      ]
                    }
                  </Text>
                )}
                {kind === 'grid_consent' && (
                  <Text className='text-caption text-secondary'>
                    Jep kufirin për kontrollin e fuqisë AC. Vjen nga Leja dhe
                    kyçja.
                  </Text>
                )}
              </td>
              {(['kulm', 'toke'] as const).map((type) => (
                <td key={type} className={TD}>
                  <Checkbox
                    aria-label={`${label}, ${type === 'kulm' ? 'kulm' : 'tokë'}`}
                    checked={docs[type].includes(kind)}
                    disabled={!canEdit}
                    onChange={(e) =>
                      toggleDoc(type, kind, e.currentTarget.checked)
                    }
                  />
                </td>
              ))}
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel
        title='Grupet e detyrueshme të kostos'
        description='Çdo grup me «Duhet» ose ka çmim në ofertë, ose shkruhet si përjashtim që del në PDF.'
        footer={
          <Box className='flex flex-wrap items-center justify-between gap-3'>
            <Text className='text-caption text-secondary'>
              Kulm: {need('requiredKulm')} grupe që duhen · Tokë:{' '}
              {need('requiredToke')}
            </Text>
            {canEdit && (
              <Button
                variant='light'
                leftSection={<IconPlus size={16} aria-hidden />}
                onClick={() =>
                  setGroups([
                    ...shownGroups,
                    {
                      id: `new-${shownGroups.length}`,
                      label: '',
                      requiredKulm: 'JO',
                      requiredToke: 'JO',
                      bucket: 'punet',
                    },
                  ])
                }
              >
                Shto grup
              </Button>
            )}
          </Box>
        }
      >
        <Table head={['Grupi i kostos', 'Kulm', 'Tokë']} minWidth={520}>
          {shownGroups.map((g) => (
            <tr key={g.id} className={TR}>
              <td className={TD}>
                {g.key ? (
                  <Text className='text-sub font-semibold'>{g.label}</Text>
                ) : (
                  <TextInput
                    size='sm'
                    aria-label='Emri i grupit të ri'
                    placeholder='Emri i grupit'
                    value={g.label}
                    onChange={(e) =>
                      setGroup(g.id, { label: e.currentTarget.value })
                    }
                  />
                )}
              </td>
              {(['requiredKulm', 'requiredToke'] as const).map((f) => (
                <td key={f} className={TD}>
                  <Select
                    size='sm'
                    aria-label={`${g.label || 'Grupi i ri'}, ${f === 'requiredKulm' ? 'kulm' : 'tokë'}`}
                    data={REQUIREMENT}
                    value={g[f]}
                    allowDeselect={false}
                    disabled={!canEdit}
                    onChange={(v) =>
                      v && setGroup(g.id, { [f]: v as CostRequirement })
                    }
                    styles={{ root: { width: 150 } }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </Table>
      </Panel>

      <Box className='grid gap-5 lg:grid-cols-2'>
        <Panel
          title='Temperaturat e projektimit'
          description='Përdoren në tensionin e vargut dhe në dritaren MPPT.'
        >
          <Box className='flex flex-wrap gap-5'>
            {temps.map((r) => (
              <Box key={r.key}>
                <Text className='mb-1 text-sub font-semibold'>
                  {r.label} °C
                </Text>
                <NumField
                  label={r.label}
                  value={draft.cell(r.key, 'ALL').min}
                  suffix='°C'
                  disabled={!canEdit}
                  onChange={(v) => draft.update(r.key, 'ALL', { min: v })}
                />
              </Box>
            ))}
          </Box>
          <Text className='mt-3 text-caption text-secondary'>
            Shembull. I cakton inxhinieri kryesor sipas të dhënave të motit. Për
            një vend të veçantë ndryshohen në Projektin teknik.
          </Text>
        </Panel>

        <Panel
          title='Nga vijnë të dhënat'
          description='Pa fletë teknike ose pa të dhënën, kontrolli del Mungon.'
        >
          <Box className='flex flex-col gap-2'>
            {[
              ['Fletët teknike', 'katalogu i produkteve në Stoku'],
              ['Sasitë', 'receta e projektit'],
              ['Kostot', 'Stoku, me datë dhe burim'],
              ['Pëlqimi për kyçje', 'Leja dhe kyçja'],
              ['Vlerësimi PVGIS', 'e shkruan inxhinieri në Projektin teknik'],
            ].map(([a, b]) => (
              <Box key={a} className='flex justify-between gap-4 text-sub'>
                <Text className='text-sub font-semibold'>{a}</Text>
                <Text className='text-right text-sub text-secondary'>{b}</Text>
              </Box>
            ))}
          </Box>
        </Panel>
      </Box>

      <Panel
        title='Montimi dhe kulmi'
        description='Cili montim përputhet me cilin kulm (kontrolli C8). Pa tabelë, kontrolli del Mungon.'
      >
        {view.settings.roofTypes.length === 0 || roofMounts.length === 0 ? (
          <Text className='text-sub text-secondary'>
            Mungojnë llojet e kulmit ose të montimit.
          </Text>
        ) : (
          <Table
            head={['Kulmi', ...roofMounts.map((m) => m.label)]}
            minWidth={560}
          >
            {view.settings.roofTypes.map((roof) => (
              <tr key={roof.key} className={TR}>
                <td className={TD}>
                  <Text className='text-sub font-semibold'>{roof.label}</Text>
                </td>
                {roofMounts.map((m) => {
                  const k = `${m.key}|${roof.key}`;
                  return (
                    <td key={m.key} className={TD}>
                      <Checkbox
                        aria-label={`${m.label} për ${roof.label}`}
                        checked={matrix[k] ?? allowed(m.key, roof.key)}
                        disabled={!canEdit}
                        onChange={(e) => {
                          const on = e.currentTarget.checked;
                          setMatrix((prev) => ({ ...prev, [k]: on }));
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      {canEdit && dirty && (
        <Card
          padding='sm'
          className='sticky bottom-4 z-10 flex flex-wrap items-center gap-3 shadow-raised'
        >
          <Button onClick={() => setAsking(true)}>Ruaj kontrollet</Button>
          <Button variant='default' onClick={reset}>
            Anulo ndryshimet
          </Button>
          <Text className='text-caption text-secondary'>
            {lines.length} ndryshime. I ndryshon inxhinieri kryesor. Çdo
            ndryshim shkruhet te Gjurmët.
          </Text>
        </Card>
      )}

      <ReasonModal
        opened={asking}
        onClose={() => setAsking(false)}
        title='Ruaj kontrollet'
        lines={lines}
        loading={saving}
        onSave={(reason) => void save(reason).catch(() => undefined)}
      />
    </Box>
  );
};

const word = (r: CostRequirement) =>
  REQUIREMENT.find((x) => x.value === r)?.label ?? r;

const labelOf = (view: LimitsView, kind: 'mount' | 'roof', key: string) =>
  (kind === 'mount' ? view.settings.mountTypes : view.settings.roofTypes).find(
    (x) => x.key === key,
  )?.label ?? key;

export default TechnicalLimitsTab;
