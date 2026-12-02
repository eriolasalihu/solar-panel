import {
  Anchor,
  Box,
  Button,
  Group,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconChevronDown, IconChevronUp, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { Card, cx, FormModal, TagPill } from '@/components/common';
import type { OfferView } from '../api/ofertat';
import type { OfferWork } from '../hooks/useOfferWork';
import {
  INVERTER_GROUP,
  PANEL_GROUP,
  type CostSource,
  type LineValues,
} from '../shared/ofertat-engine';
import { Q } from '../shared/ofertat-exact';
import {
  fmtBpLimit,
  fmtDate,
  fmtEur,
  fmtEurPerWp,
  fmtNum,
  fmtShare,
} from '../shared/ofertat-format';
import { stockPill, worstPill, type DraftLine } from '../shared/ofertat-offer';
import { OfferPart, StockTag } from './OfferParts';
import {
  BASIS_TEXT,
  BUCKET_NOTES,
  centsFromText,
  COST_SOURCE_TEXT,
  decFromText,
  WORDS,
} from './offerText';
import { TD, TH, TR } from './uiText';

const SOURCES = (Object.keys(COST_SOURCE_TEXT) as CostSource[]).map((k) => ({
  value: k,
  label: COST_SOURCE_TEXT[k],
}));

const qtyText = (q: Q | null) => (q ? fmtNum(q, 2).replace(/\.00$/, '') : '—');

/** "€55.00 për kWp", "11 m për panel · €0.68 për m", "shumë e plotë · vlerësim". */
const factorText = (l: LineValues, unit: string, seeCost: boolean) => {
  const cost =
    seeCost && l.unitCostCents !== null
      ? `${fmtEur(l.unitCostCents, 2)} për ${unit}`
      : null;
  const source =
    seeCost && l.costSource && l.costSource !== 'purchase'
      ? COST_SOURCE_TEXT[l.costSource]
      : null;
  if (!l.basis) {
    return [cost, source, 'shtuar me dorë'].filter(Boolean).join(' · ');
  }
  if (l.basis === 'fixed') {
    return ['shumë e plotë', source].filter(Boolean).join(' · ');
  }
  const f = Q.of(l.factor ?? 0);
  const per = f.eq(1)
    ? null
    : `${fmtNum(f, 2).replace(/\.00$/, '')} ${unit} ${BASIS_TEXT[l.basis]}`;
  return [per, cost, source].filter(Boolean).join(' · ') || BASIS_TEXT[l.basis];
};

/** Part 3 "Kostot" (8.3): four groups, the lines, the total. */
const CostPart = ({ work, view }: { work: OfferWork; view: OfferView }) => {
  const { draft, evaluation, update } = work;
  const [open, setOpen] = useState(!view.can.seeCost);
  const [costFor, setCostFor] = useState<DraftLine | null>(null);
  const [excludeFor, setExcludeFor] = useState<DraftLine | null>(null);
  const [adding, setAdding] = useState(false);
  if (!draft || !evaluation) return null;
  const seeCost = view.can.seeCost;
  const edit = view.can.edit;
  const cost = evaluation.cost;
  const byKey = new Map(cost.lines.map((l) => [l.key, l]));
  const pillOf = (l: DraftLine) =>
    stockPill(
      l,
      byKey.get(l.key)?.qty ?? null,
      l.productId ? view.stock[l.productId] : null,
    );
  const mainPill = worstPill(
    draft.lines
      .filter((l) => [PANEL_GROUP, INVERTER_GROUP].includes(l.groupKey))
      .map(pillOf),
  );
  const setLine = (key: string, change: Partial<DraftLine>) =>
    update((d) => ({
      ...d,
      lines: d.lines.map((l) => (l.key === key ? { ...l, ...change } : l)),
    }));
  const type = draft.projectType === 'kulm' ? 'kulm' : 'tokë';

  return (
    <OfferPart
      id='kostot'
      no={3}
      title='Kostot'
      description={
        view.recipe
          ? `Sasitë vijnë nga receta «${view.recipe.name}» dhe ndjekin numrin e paneleve.${seeCost ? ' Kostot vijnë nga Stoku.' : ''}`
          : 'Sasitë dhe kostot e artikujve.'
      }
    >
      {seeCost && (
        <Box className='grid gap-3 sm:grid-cols-2'>
          {cost.buckets.map((b, i) => (
            <Card key={b.key} muted padding='sm'>
              <Group justify='space-between' wrap='nowrap'>
                <Text className='text-sub font-semibold text-default'>
                  {b.label}
                </Text>
                <Text className='text-caption text-secondary'>
                  {b.share ? fmtShare(b.share) : '—'}
                </Text>
              </Group>
              <Text className='text-lead font-bold tabular-nums text-default'>
                {fmtEur(b.cents, 2)}
              </Text>
              <Box className='mt-2 h-1.5 overflow-hidden rounded-full bg-line'>
                <Box
                  className='h-full bg-primary'
                  style={{
                    width: b.share ? `${b.share.toNumber() * 100}%` : 0,
                  }}
                />
              </Box>
              <Text className='mt-1.5 text-caption text-secondary'>
                {b.key === 'rezerva'
                  ? WORDS.reserveNote(fmtBpLimit(draft.reserveBp), type)
                  : BUCKET_NOTES[b.key]}
              </Text>
              {i === 0 && mainPill && (
                <Box mt={6}>
                  <StockTag pill={mainPill} />
                </Box>
              )}
            </Card>
          ))}
        </Box>
      )}

      {open && (
        <Box className='-mx-1 mt-3 overflow-x-auto'>
          <table
            className='w-full border-collapse'
            style={{ minWidth: seeCost ? 720 : 520 }}
          >
            <thead>
              <tr className='border-b border-line'>
                <th className={TH}>Artikulli</th>
                <th className={TH}>Sasia</th>
                {seeCost && <th className={TH}>Kosto</th>}
                <th className={TH}>Stoku</th>
                {edit && <th className={TH} aria-label='Veprime' />}
              </tr>
            </thead>
            <tbody>
              {draft.lines.map((l) => {
                const v = byKey.get(l.key);
                return (
                  <tr
                    key={l.key}
                    className={cx(TR, l.excluded && 'opacity-60')}
                  >
                    <td className={TD}>
                      <Text
                        className={cx(
                          'text-sub font-semibold',
                          l.excluded && 'line-through',
                        )}
                      >
                        {l.label}
                      </Text>
                      <Text className='text-caption text-secondary'>
                        {v ? factorText(v, l.unit, seeCost) : ''}
                        {seeCost && l.costDate
                          ? ` · ${fmtDate(l.costDate)}`
                          : ''}
                      </Text>
                      {l.excluded && (
                        <Text className='text-caption text-warning-fg'>
                          Përjashtuar: {l.exclusionNote}
                        </Text>
                      )}
                    </td>
                    <td className={TD}>
                      <QtyCell
                        line={l}
                        qty={v?.qty ?? null}
                        recipeQty={v?.qtyRecipe ?? null}
                        edit={edit}
                        onChange={(qtyHand) => setLine(l.key, { qtyHand })}
                      />
                    </td>
                    {seeCost && (
                      <td className={cx(TD, 'tabular-nums')}>
                        {v?.costCents !== null && v?.costCents !== undefined ? (
                          fmtEur(v.costCents, 2)
                        ) : (
                          <TagPill label='Mungon' tone='danger' />
                        )}
                        {view.can.price && (
                          <Anchor
                            component='button'
                            type='button'
                            className='block text-caption'
                            onClick={() => setCostFor(l)}
                          >
                            Ndrysho koston
                          </Anchor>
                        )}
                      </td>
                    )}
                    <td className={TD}>
                      <StockTag pill={pillOf(l)} long />
                    </td>
                    {edit && (
                      <td className={cx(TD, 'whitespace-nowrap text-right')}>
                        {l.excluded ? (
                          <Anchor
                            component='button'
                            type='button'
                            className='text-caption'
                            onClick={() =>
                              setLine(l.key, {
                                excluded: false,
                                exclusionNote: null,
                              })
                            }
                          >
                            Përfshi
                          </Anchor>
                        ) : (
                          <Anchor
                            component='button'
                            type='button'
                            className='text-caption'
                            onClick={() => setExcludeFor(l)}
                          >
                            Përjashto
                          </Anchor>
                        )}
                        {l.qtySource === 'hand' && (
                          <Anchor
                            component='button'
                            type='button'
                            className='ml-3 text-caption'
                            c='var(--ds-danger-fg)'
                            onClick={() =>
                              update((d) => ({
                                ...d,
                                lines: d.lines.filter((x) => x.key !== l.key),
                              }))
                            }
                          >
                            Hiq
                          </Anchor>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {seeCost && (
                <tr className={TR}>
                  <td className={TD}>
                    <Text className='text-sub font-semibold'>
                      Rezervë për rreziqe
                    </Text>
                    <Text className='text-caption text-secondary'>
                      {fmtBpLimit(draft.reserveBp)} e kostos pa rezervë
                    </Text>
                  </td>
                  <td className={TD}>—</td>
                  <td className={cx(TD, 'tabular-nums')}>
                    {fmtEur(cost.reserveCents, 2)}
                  </td>
                  <td className={TD} />
                  {edit && <td className={TD} />}
                </tr>
              )}
            </tbody>
          </table>
        </Box>
      )}

      <Box className='mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3'>
        {seeCost && (
          <Button
            size='sm'
            variant='default'
            rightSection={
              open ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />
            }
            onClick={() => setOpen(!open)}
          >
            {open
              ? 'Fshih artikujt'
              : `Shfaq të ${draft.lines.length} artikujt`}
          </Button>
        )}
        {edit && (
          <Button
            size='sm'
            variant='default'
            leftSection={<IconPlus size={14} />}
            onClick={() => setAdding(true)}
          >
            Shto artikull
          </Button>
        )}
        {seeCost && (
          <Box className='ml-auto text-right'>
            <Text className='text-caption text-secondary'>Kosto gjithsej</Text>
            <Text className='text-lead font-bold tabular-nums text-default'>
              {fmtEur(cost.costCents, 2)}
              {cost.costPerWp && (
                <Text
                  component='span'
                  className='ml-2 text-sub font-normal text-secondary'
                >
                  {fmtEurPerWp(cost.costPerWp)}
                </Text>
              )}
            </Text>
          </Box>
        )}
      </Box>

      <CostModal
        line={costFor}
        onClose={() => setCostFor(null)}
        onSave={(c) => {
          if (costFor) setLine(costFor.key, c);
          setCostFor(null);
        }}
      />
      <ExcludeModal
        line={excludeFor}
        onClose={() => setExcludeFor(null)}
        onSave={(note) => {
          if (excludeFor) {
            setLine(excludeFor.key, { excluded: true, exclusionNote: note });
          }
          setExcludeFor(null);
        }}
      />
      <AddLineModal
        opened={adding}
        groups={view.options.costGroups}
        seeCost={view.can.price}
        onClose={() => setAdding(false)}
        onSave={(line) => {
          update((d) => ({ ...d, lines: [...d.lines, line] }));
          setAdding(false);
        }}
      />
    </OfferPart>
  );
};

/** The quantity: as the recipe gives it, or typed ("me dorë", with a reset). */
const QtyCell = ({
  line,
  qty,
  recipeQty,
  edit,
  onChange,
}: {
  line: DraftLine;
  qty: Q | null;
  recipeQty: Q | null;
  edit: boolean;
  onChange: (qtyHand: string | null) => void;
}) => {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? qtyText(qty).replace(/,/g, '');
  const commit = () => {
    if (text === null) return;
    const v = decFromText(text);
    setText(null);
    if (v === null) return;
    if (line.qtySource !== 'hand' && recipeQty && Q.of(v).eq(recipeQty)) {
      onChange(null);
    } else onChange(v);
  };
  const hand = line.qtySource !== 'hand' && line.qtyHand !== null;
  return (
    <Box>
      {edit ? (
        <TextInput
          size='xs'
          aria-label={`Sasia e ${line.label}`}
          value={shown}
          inputMode='decimal'
          onChange={(e) => setText(e.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          rightSection={
            <Text className='text-caption text-secondary'>{line.unit}</Text>
          }
          rightSectionWidth={Math.max(30, line.unit.length * 8 + 12)}
          styles={{ root: { width: 130 } }}
        />
      ) : (
        <Text className='text-sub tabular-nums'>
          {qtyText(qty)} {line.unit}
        </Text>
      )}
      {hand && (
        <Text className='text-caption text-warning-fg'>
          me dorë · receta {qtyText(recipeQty)}{' '}
          {edit && (
            <Anchor
              component='button'
              type='button'
              className='text-caption'
              onClick={() => onChange(null)}
            >
              Kthe
            </Anchor>
          )}
        </Text>
      )}
    </Box>
  );
};

const today = () => new Date().toISOString().slice(0, 10);

/** An edited unit cost asks for its source (8.3). */
const CostModal = ({
  line,
  onClose,
  onSave,
}: {
  line: DraftLine | null;
  onClose: () => void;
  onSave: (
    c: Pick<DraftLine, 'unitCostCents' | 'costSource' | 'costDate'>,
  ) => void;
}) => {
  const [text, setText] = useState('');
  const [source, setSource] = useState<CostSource | null>(null);
  const [key, setKey] = useState<string | null>(null);
  if (line && key !== line.key) {
    setKey(line.key);
    setText(
      line.unitCostCents !== null ? (line.unitCostCents / 100).toFixed(2) : '',
    );
    setSource(null);
  }
  const cents = centsFromText(text);
  return (
    <FormModal
      opened={line !== null}
      onClose={onClose}
      title={line ? `Kostoja e «${line.label}»` : ''}
      size='md'
      submitLabel='Vendos koston'
      disabled={cents === null || !source}
      summary='Kostoja vlen vetëm për këtë ofertë. Kostoja e Stokut ndryshon te Kufijtë e rojës › Katalogu.'
      onSubmit={(e) => {
        e.preventDefault();
        if (cents !== null && source) {
          onSave({
            unitCostCents: cents,
            costSource: source,
            costDate: today(),
          });
        }
      }}
    >
      <TextInput
        label={`Kosto për njësi (${line?.unit ?? ''}), €`}
        value={text}
        inputMode='decimal'
        onChange={(e) => setText(e.currentTarget.value)}
        error={
          text && cents === null ? 'Shkruaj një shumë, p.sh. 69.60' : undefined
        }
        data-autofocus
      />
      <Select
        label='Burimi i kostos'
        data={SOURCES}
        value={source}
        onChange={(v) => setSource(v as CostSource | null)}
        mt='sm'
        allowDeselect={false}
      />
    </FormModal>
  );
};

/** A line is excluded with a written note, never deleted (A-14). */
const ExcludeModal = ({
  line,
  onClose,
  onSave,
}: {
  line: DraftLine | null;
  onClose: () => void;
  onSave: (note: string) => void;
}) => {
  const [note, setNote] = useState('');
  return (
    <FormModal
      opened={line !== null}
      onClose={() => {
        setNote('');
        onClose();
      }}
      title={line ? `Përjashto «${line.label}»` : ''}
      size='md'
      submitLabel='Përjashto'
      disabled={!note.trim()}
      summary='Artikulli mbetet në ofertë, pa kosto, me shënimin tënd.'
      onSubmit={(e) => {
        e.preventDefault();
        onSave(note.trim());
        setNote('');
      }}
    >
      <TextInput
        label='Pse përjashtohet?'
        placeholder='P.sh. e jep klienti'
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        data-autofocus
      />
    </FormModal>
  );
};

/** "Shto artikull": a line with a cost group, a quantity and a cost. */
const AddLineModal = ({
  opened,
  groups,
  seeCost,
  onClose,
  onSave,
}: {
  opened: boolean;
  groups: OfferView['options']['costGroups'];
  seeCost: boolean;
  onClose: () => void;
  onSave: (line: DraftLine) => void;
}) => {
  const [group, setGroup] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('copë');
  const [cost, setCost] = useState('');
  const [source, setSource] = useState<CostSource | null>(null);
  const q = decFromText(qty);
  const cents = cost ? centsFromText(cost) : null;
  const ok =
    group &&
    label.trim() &&
    q &&
    unit.trim() &&
    (!cost || (cents !== null && source));
  const reset = () => {
    setGroup(null);
    setLabel('');
    setQty('1');
    setUnit('copë');
    setCost('');
    setSource(null);
  };
  return (
    <FormModal
      opened={opened}
      onClose={() => {
        reset();
        onClose();
      }}
      title='Shto artikull'
      size='md'
      submitLabel='Shto'
      disabled={!ok}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok || !group || !q) return;
        onSave({
          key: `hand-${Date.now().toString(36)}`,
          groupKey: group,
          label: label.trim(),
          productId: null,
          serviceKey: null,
          unit: unit.trim(),
          qtySource: 'hand',
          basis: null,
          factor: null,
          qtyHand: q,
          unitCostCents: cents,
          costSource: cents !== null ? source : null,
          costDate: cents !== null ? today() : null,
          leadTimeWeeks: null,
          excluded: false,
          exclusionNote: null,
        });
        reset();
      }}
    >
      <Select
        label='Grupi i kostos'
        data={groups.map((g) => ({ value: g.key, label: g.label }))}
        value={group}
        onChange={setGroup}
        searchable
        data-autofocus
      />
      <TextInput
        label='Artikulli'
        value={label}
        onChange={(e) => setLabel(e.currentTarget.value)}
        mt='sm'
      />
      <Group grow mt='sm'>
        <TextInput
          label='Sasia'
          value={qty}
          inputMode='decimal'
          onChange={(e) => setQty(e.currentTarget.value)}
        />
        <TextInput
          label='Njësia'
          value={unit}
          onChange={(e) => setUnit(e.currentTarget.value)}
        />
      </Group>
      {seeCost && (
        <Group grow mt='sm'>
          <TextInput
            label='Kosto për njësi, €'
            value={cost}
            inputMode='decimal'
            onChange={(e) => setCost(e.currentTarget.value)}
          />
          <Select
            label='Burimi'
            data={SOURCES}
            value={source}
            onChange={(v) => setSource(v as CostSource | null)}
          />
        </Group>
      )}
    </FormModal>
  );
};

export default CostPart;
