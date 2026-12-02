import {
  ActionIcon,
  Box,
  Button,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconCheck, IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import {
  EmptyState,
  FormModal,
  LoadState,
  Panel,
  StatusPill,
} from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type {
  Basis,
  ProjectKind,
  Recipe,
  RecipeInput,
  RecipeLineInput,
  RecipesView,
} from '../api/ofertat';
import {
  useConfirmRecipe,
  useOfertatMe,
  useOfertatRecipes,
  useSaveRecipe,
} from '../queries';
import {
  CONFIRMED,
  fmtWhen,
  INACTIVE,
  Table,
  TD,
  TR,
  UNCONFIRMED,
} from '@/features/ofertat/components';

const TYPE_LABEL: Record<ProjectKind, string> = { KULM: 'Kulm', TOKE: 'Tokë' };

/**
 * "Kufijtë e rojës › Recetat" (8.8): one card per recipe. A recipe is used
 * only after "Konfirmo recetën"; editing a confirmed one makes a new one.
 */
const RecipesTab = () => {
  const q = useOfertatRecipes();
  return (
    <LoadState
      loading={q.isPending}
      error={q.isError ? getApiErrorMessage(q.error) : null}
      empty={null}
    >
      {q.data && <Recipes view={q.data} />}
    </LoadState>
  );
};

const lookOf = (r: Recipe) =>
  r.confirmed ? (r.active ? CONFIRMED : INACTIVE) : UNCONFIRMED;

const Recipes = ({ view }: { view: RecipesView }) => {
  const { me } = useOfertatMe();
  const canEdit = me.can.editCatalog;
  const confirm = useConfirmRecipe();
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null);
  const shown = [...view.recipes].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(!b.confirmed) - Number(!a.confirmed) ||
      b.id - a.id,
  );

  return (
    <Box className='flex flex-col gap-5'>
      <Box className='flex flex-wrap items-center justify-between gap-3'>
        <Text className='max-w-2xl text-sub text-secondary'>
          Receta jep rreshtat e ofertës dhe sasitë sipas numrit të paneleve.
          Kostot nuk janë në recetë: vijnë nga Stoku në çastin kur hapet oferta.
          Një recetë përdoret vetëm pasi ta konfirmojë inxhinieri kryesor.
        </Text>
        {canEdit && (
          <Button
            leftSection={<IconPlus size={16} aria-hidden />}
            onClick={() => setEditing('new')}
          >
            Shto recetë
          </Button>
        )}
      </Box>

      {shown.length === 0 && (
        <EmptyState title='Ende pa receta'>
          Pa recetë të konfirmuar për një lloj projekti, oferta e re për të nuk
          hapet.
        </EmptyState>
      )}

      {shown.map((r) => (
        <Panel
          key={r.id}
          title={r.name}
          description={[
            TYPE_LABEL[r.projectType],
            r.roofLabel ?? (r.projectType === 'KULM' ? 'çdo kulm' : null),
            r.mountLabel,
            `rezerva ${r.reserveBp / 100}%`,
          ]
            .filter(Boolean)
            .join(' · ')}
          action={<StatusPill look={lookOf(r)} size='sm' />}
          footer={
            <Box className='flex flex-wrap items-center gap-3'>
              {canEdit && !r.confirmed && (
                <Button
                  color='success'
                  leftSection={<IconCheck size={16} aria-hidden />}
                  loading={confirm.isPending && confirm.variables === r.id}
                  onClick={() => confirm.mutate(r.id)}
                >
                  Konfirmo recetën
                </Button>
              )}
              {canEdit && (r.active || !r.confirmed) && (
                <Button variant='default' onClick={() => setEditing(r)}>
                  Ndrysho
                </Button>
              )}
              <Text className='text-caption text-secondary'>
                {r.confirmed
                  ? `Konfirmuar nga ${r.confirmed.by}, ${fmtWhen(r.confirmed.at)}`
                  : r.replacesId
                    ? `Ndryshim i recetës #${r.replacesId}; ajo mbetet në përdorim deri në konfirmim.`
                    : 'Pret konfirmimin e inxhinierit kryesor.'}
                {r.confirmed && canEdit && r.active
                  ? ' · Një ndryshim krijon një recetë të re.'
                  : ''}
              </Text>
            </Box>
          }
        >
          <Table
            head={[
              'Grupi',
              'Artikulli',
              'Baza',
              'Faktori',
              'Njësia',
              'Afati i porosisë',
            ]}
            minWidth={760}
          >
            {r.lines.map((l) => (
              <tr key={l.id} className={TR}>
                <td className={TD}>{l.groupLabel}</td>
                <td className={TD}>
                  <Text className='text-sub font-semibold'>{l.label}</Text>
                  <Text className='text-caption text-secondary'>{l.item}</Text>
                </td>
                <td className={TD}>{l.basisLabel}</td>
                <td className={`${TD} tabular-nums`}>{trimDec(l.factor)}</td>
                <td className={TD}>{l.unit}</td>
                <td className={TD}>
                  {l.leadTimeWeeks === null ? '–' : `${l.leadTimeWeeks} javë`}
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      ))}

      {editing && (
        <RecipeModal
          view={view}
          recipe={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Box>
  );
};

const trimDec = (v: string) =>
  v.includes('.') ? v.replace(/0+$/, '').replace(/\.$/, '') : v;

type LineDraft = RecipeLineInput & {
  uid: number;
  itemKind: 'product' | 'service';
};

let uid = 0;
const toDraft = (l: Partial<RecipeLineInput>): LineDraft => ({
  uid: ++uid,
  costGroupKey: l.costGroupKey ?? '',
  label: l.label ?? '',
  productId: l.productId ?? null,
  serviceKey: l.serviceKey ?? null,
  itemKind: l.serviceKey ? 'service' : 'product',
  basis: l.basis ?? 'PER_PANEL',
  factor: l.factor ?? '1',
  unit: l.unit ?? 'copë',
  leadTimeWeeks: l.leadTimeWeeks ?? null,
});

/** Add or change a recipe: its type, roof, mount, reserve and lines. */
const RecipeModal = ({
  view,
  recipe,
  onClose,
}: {
  view: RecipesView;
  recipe: Recipe | null;
  onClose: () => void;
}) => {
  const save = useSaveRecipe();
  const o = view.options;
  const [name, setName] = useState(recipe?.name ?? '');
  const [projectType, setProjectType] = useState<ProjectKind>(
    recipe?.projectType ?? 'KULM',
  );
  const [roofType, setRoofType] = useState<string | null>(
    recipe?.roofType ?? null,
  );
  const [mountType, setMountType] = useState<string | null>(
    recipe?.mountType ?? null,
  );
  const [reservePct, setReservePct] = useState(
    recipe ? String(recipe.reserveBp / 100) : '3',
  );
  const [lines, setLines] = useState<LineDraft[]>(() =>
    recipe
      ? recipe.lines.map((l) => toDraft({ ...l, factor: trimDec(l.factor) }))
      : [toDraft({})],
  );
  const setLine = (id: number, patch: Partial<LineDraft>) =>
    setLines((prev) =>
      prev.map((l) => (l.uid === id ? { ...l, ...patch } : l)),
    );

  const mounts = o.mountTypes.filter((m) =>
    projectType === 'TOKE' ? m.ground : !m.ground,
  );
  const ok =
    name.trim() !== '' &&
    lines.length > 0 &&
    lines.every(
      (l) =>
        l.costGroupKey &&
        l.label.trim() &&
        l.factor.trim() &&
        l.unit.trim() &&
        (l.itemKind === 'product' ? l.productId : l.serviceKey),
    );

  const input = (): RecipeInput => ({
    name: name.trim(),
    projectType,
    roofType: projectType === 'KULM' ? roofType : null,
    mountType,
    reservePct: reservePct.trim().replace(',', '.'),
    lines: lines.map((l) => ({
      costGroupKey: l.costGroupKey,
      label: l.label.trim(),
      productId: l.itemKind === 'product' ? l.productId : null,
      serviceKey: l.itemKind === 'service' ? l.serviceKey : null,
      basis: l.basis,
      factor: l.factor.trim().replace(',', '.'),
      unit: l.unit.trim(),
      leadTimeWeeks: l.leadTimeWeeks,
    })),
  });

  return (
    <FormModal
      opened
      onClose={onClose}
      size='xl'
      title={recipe ? `Ndrysho recetën «${recipe.name}»` : 'Recetë e re'}
      submitLabel='Ruaj recetën'
      disabled={!ok}
      loading={save.isPending}
      summaryInFooter
      summary={
        recipe?.confirmed
          ? 'Kjo recetë është e konfirmuar: ndryshimi ruhet si recetë e re që pret konfirmimin. E vjetra mbetet në përdorim deri atëherë.'
          : 'Receta përdoret pasi ta konfirmojë inxhinieri kryesor.'
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) {
          save.mutate(
            { id: recipe?.id ?? null, input: input() },
            { onSuccess: onClose },
          );
        }
      }}
    >
      <Box className='grid gap-4 sm:grid-cols-2'>
        <TextInput
          label='Emri'
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          required
        />
        <Select
          label='Lloji i projektit'
          data={[
            { value: 'KULM', label: 'Kulm' },
            { value: 'TOKE', label: 'Tokë' },
          ]}
          value={projectType}
          allowDeselect={false}
          onChange={(v) => {
            if (!v) return;
            setProjectType(v as ProjectKind);
            setMountType(null);
            if (v === 'TOKE') setRoofType(null);
          }}
        />
        {projectType === 'KULM' && (
          <Select
            label='Lloji i kulmit'
            description='Bosh: vlen për çdo kulm pa recetë të vetën'
            clearable
            data={o.roofTypes.map((r) => ({ value: r.key, label: r.label }))}
            value={roofType}
            onChange={setRoofType}
          />
        )}
        <Select
          label='Montimi'
          clearable
          data={mounts.map((m) => ({ value: m.key, label: m.label }))}
          value={mountType}
          onChange={setMountType}
        />
        <TextInput
          label='Rezerva për rreziqe'
          inputMode='decimal'
          value={reservePct}
          onChange={(e) => setReservePct(e.currentTarget.value)}
          rightSection={<Text className='text-caption text-secondary'>%</Text>}
        />
      </Box>

      <Box>
        <Text className='mb-2 text-sub font-semibold'>Rreshtat</Text>
        <Box className='flex flex-col gap-3'>
          {lines.map((l, i) => (
            <Box
              key={l.uid}
              className='grid gap-2 rounded-tile bg-surface-muted p-3 md:grid-cols-12'
            >
              <Select
                size='sm'
                className='md:col-span-3'
                aria-label={`Rreshti ${i + 1}, grupi`}
                placeholder='Grupi'
                data={o.costGroups.map((g) => ({
                  value: g.key,
                  label: g.label,
                }))}
                value={l.costGroupKey || null}
                onChange={(v) => setLine(l.uid, { costGroupKey: v ?? '' })}
              />
              <TextInput
                size='sm'
                className='md:col-span-3'
                aria-label={`Rreshti ${i + 1}, emri`}
                placeholder='Emri në ofertë'
                value={l.label}
                onChange={(e) =>
                  setLine(l.uid, { label: e.currentTarget.value })
                }
              />
              <Select
                size='sm'
                className='md:col-span-2'
                aria-label={`Rreshti ${i + 1}, artikull apo shërbim`}
                data={[
                  { value: 'product', label: 'Artikull' },
                  { value: 'service', label: 'Shërbim' },
                ]}
                value={l.itemKind}
                allowDeselect={false}
                onChange={(v) =>
                  v && setLine(l.uid, { itemKind: v as 'product' | 'service' })
                }
              />
              {l.itemKind === 'product' ? (
                <Select
                  size='sm'
                  className='md:col-span-4'
                  aria-label={`Rreshti ${i + 1}, artikulli`}
                  placeholder='Artikulli nga Stoku'
                  searchable
                  data={o.products.map((p) => ({
                    value: String(p.id),
                    label: `${p.name} · ${p.sku}`,
                  }))}
                  value={l.productId ? String(l.productId) : null}
                  onChange={(v) =>
                    setLine(l.uid, { productId: v ? Number(v) : null })
                  }
                />
              ) : (
                <Select
                  size='sm'
                  className='md:col-span-4'
                  aria-label={`Rreshti ${i + 1}, shërbimi`}
                  placeholder={
                    o.services.length
                      ? 'Shërbimi'
                      : 'Shto koston e shërbimit te Katalogu'
                  }
                  data={o.services.map((s) => ({
                    value: s.key,
                    label: s.label,
                  }))}
                  value={l.serviceKey}
                  onChange={(v) => {
                    const s = o.services.find((x) => x.key === v);
                    setLine(l.uid, {
                      serviceKey: v,
                      ...(s ? { unit: s.unit } : {}),
                    });
                  }}
                />
              )}
              <Select
                size='sm'
                className='md:col-span-3'
                aria-label={`Rreshti ${i + 1}, baza`}
                data={(Object.keys(o.basisLabels) as Basis[]).map((b) => ({
                  value: b,
                  label: o.basisLabels[b],
                }))}
                value={l.basis}
                allowDeselect={false}
                onChange={(v) => v && setLine(l.uid, { basis: v as Basis })}
              />
              <TextInput
                size='sm'
                className='md:col-span-2'
                aria-label={`Rreshti ${i + 1}, faktori`}
                placeholder='Faktori'
                inputMode='decimal'
                value={l.factor}
                onChange={(e) =>
                  setLine(l.uid, { factor: e.currentTarget.value })
                }
              />
              <TextInput
                size='sm'
                className='md:col-span-2'
                aria-label={`Rreshti ${i + 1}, njësia`}
                placeholder='Njësia'
                value={l.unit}
                onChange={(e) =>
                  setLine(l.uid, { unit: e.currentTarget.value })
                }
              />
              <TextInput
                size='sm'
                className='md:col-span-3'
                aria-label={`Rreshti ${i + 1}, afati i porosisë në javë`}
                placeholder='Afati i porosisë, javë'
                inputMode='numeric'
                value={
                  l.leadTimeWeeks === null || l.leadTimeWeeks === undefined
                    ? ''
                    : String(l.leadTimeWeeks)
                }
                onChange={(e) => {
                  const t = e.currentTarget.value.replace(/\D/g, '');
                  setLine(l.uid, {
                    leadTimeWeeks: t === '' ? null : Number(t),
                  });
                }}
              />
              <Box className='flex items-center justify-end md:col-span-2'>
                <ActionIcon
                  variant='subtle'
                  color='danger'
                  aria-label={`Hiq rreshtin ${i + 1}`}
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((prev) => prev.filter((x) => x.uid !== l.uid))
                  }
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Box>
            </Box>
          ))}
        </Box>
        <Button
          mt='sm'
          variant='light'
          leftSection={<IconPlus size={16} aria-hidden />}
          onClick={() => setLines((prev) => [...prev, toDraft({})])}
        >
          Shto rresht
        </Button>
      </Box>
    </FormModal>
  );
};

export default RecipesTab;
