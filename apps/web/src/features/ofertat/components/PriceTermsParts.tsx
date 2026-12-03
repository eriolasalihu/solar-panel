import {
  ActionIcon,
  Box,
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  Text,
  TextInput,
} from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { TagPill } from '@/components/common';
import type { OfferView } from '../api/ofertat';
import type { OfferWork } from '../hooks/useOfferWork';
import { roundTo1000 } from '../shared/ofertat-engine';
import { Q } from '../shared/ofertat-exact';
import {
  addDays,
  fmtBpLimit,
  fmtDate,
  fmtEur,
  fmtEurPerWp,
  fmtNum,
  fmtShare,
} from '../shared/ofertat-format';
import { OfferPart, PriceRuler, Stepper, ValueBox } from './OfferParts';
import { centsFromText, WORDS } from './offerText';

const MARGIN_MIN = 500;
const MARGIN_MAX = 4000;
const MARGIN_STEP = 50;

/** Part 4 "Çmimi" (8.3): target margin, the price, €/Wp, discount, ruler. */
export const PricePart = ({
  work,
  view,
}: {
  work: OfferWork;
  view: OfferView;
}) => {
  const { draft, evaluation, update, context } = work;
  const [text, setText] = useState<string | null>(null);
  if (!draft || !evaluation || !context) return null;
  const price = evaluation.price;
  const can = view.can.price;
  const l = context.limits;
  const typed = draft.typedPriceCents !== null;
  const commit = () => {
    if (text === null) return;
    const cents = centsFromText(text);
    setText(null);
    if (cents !== null) update((d) => ({ ...d, typedPriceCents: cents }));
  };
  const setMargin = (bp: number) =>
    update((d) => ({ ...d, targetMarginBp: bp, typedPriceCents: null }));

  return (
    <OfferPart
      id='cmimi'
      no={4}
      title='Çmimi'
      description='Vendos marzhën ose shkruaj çmimin. Tjetra llogaritet vetë.'
    >
      <Box className='grid gap-3 md:grid-cols-[minmax(0,200px)_minmax(0,1fr)_minmax(0,200px)]'>
        <Stepper
          label='Marzha e synuar'
          value={fmtBpLimit(draft.targetMarginBp)}
          sub={WORDS.standardMargin(fmtBpLimit(draft.standardMarginBp))}
          disabled={!can}
          minusDisabled={draft.targetMarginBp <= MARGIN_MIN}
          plusDisabled={draft.targetMarginBp >= MARGIN_MAX}
          onMinus={() => setMargin(draft.targetMarginBp - MARGIN_STEP)}
          onPlus={() => setMargin(draft.targetMarginBp + MARGIN_STEP)}
        />
        <Box className='rounded-tile bg-surface p-3 ring-1 ring-inset ring-line'>
          <TextInput
            label='Çmimi i ofertës, pa TVSH (€)'
            value={text ?? fmtNum(Q.frac(price.priceCents, 100), 2)}
            inputMode='decimal'
            disabled={!can}
            onChange={(e) => setText(e.currentTarget.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            size='md'
            styles={{ input: { fontWeight: 700, fontSize: 18 } }}
          />
          <Text className='mt-1 text-caption text-secondary'>
            {typed
              ? 'E shkruar me dorë. Marzha llogaritet nga çmimi.'
              : 'Nga marzha e synuar, rrumbullakuar lart në €100.'}
          </Text>
          {can && (
            <Box className='mt-2 grid grid-cols-2 gap-2'>
              <Button
                size='xs'
                variant='light'
                onClick={() =>
                  update((d) => ({
                    ...d,
                    typedPriceCents: roundTo1000(price.priceCents),
                  }))
                }
              >
                Rrumbullakos në €1,000
              </Button>
              <Button
                size='xs'
                variant='default'
                onClick={() =>
                  update((d) => ({
                    ...d,
                    targetMarginBp: d.standardMarginBp,
                    typedPriceCents: null,
                  }))
                }
              >
                {WORDS.standardMarginButton}
              </Button>
            </Box>
          )}
        </Box>
        <Box className='flex flex-col gap-3'>
          <ValueBox
            label='Çmimi për Wp'
            value={price.pricePerWp ? fmtEurPerWp(price.pricePerWp) : '—'}
            note={
              l.wpMinEur !== null && l.wpMaxEur !== null
                ? `brezi ${fmtNum(Q.of(l.wpMinEur), 3)}–${fmtNum(Q.of(l.wpMaxEur), 3)}`
                : undefined
            }
          />
          <ValueBox
            label={WORDS.discountFromStandard}
            value={fmtShare(price.discount)}
            note={
              l.discountMaxBp !== null
                ? `deri ${fmtBpLimit(l.discountMaxBp)} pa miratim`
                : undefined
            }
          />
        </Box>
      </Box>
      <Text className='mt-5 text-label uppercase tracking-label text-secondary'>
        Ku qëndron çmimi
      </Text>
      <PriceRuler ruler={price.ruler} />
    </OfferPart>
  );
};

/** Part 5 "Kushtet" (8.3): closed chips; open, every term with defaults. */
export const TermsPart = ({
  work,
  view,
}: {
  work: OfferWork;
  view: OfferView;
}) => {
  const { draft, evaluation, update } = work;
  const [open, setOpen] = useState(false);
  if (!draft || !evaluation) return null;
  const edit = view.can.edit;
  const seeCost = view.can.seeCost;
  const plan = draft.paymentPlan;
  const planKey = plan.map((s) => s.shareBp / 100).join(' · ');
  const today = new Date().toISOString().slice(0, 10);

  return (
    <OfferPart
      id='kushtet'
      no={5}
      title='Kushtet'
      description={
        open
          ? undefined
          : 'Kushtet standarde janë vendosur vetë. Hape vetëm kur duhet t’i ndryshosh.'
      }
      action={
        <Button size='xs' variant='default' onClick={() => setOpen(!open)}>
          {open ? 'Mbyll' : edit ? 'Ndrysho' : 'Shiko'}
        </Button>
      }
    >
      {!open ? (
        <Group gap='xs'>
          <TagPill label={`Pagesa ${planKey}`} />
          <TagPill label={`Vlen ${draft.validityDays} ditë`} />
          <TagPill
            label={`Afati ${draft.deliveryWeeks} javë${draft.deliveryNote ? ` ${draft.deliveryNote}` : ''}`}
          />
          <TagPill
            label={`Garancia e punimeve ${draft.workmanshipWarrantyYears} vjet`}
          />
          <TagPill label={`${draft.exclusions.length} përjashtime`} />
          {draft.conditions.map((c) => (
            <TagPill key={c} label={`Kusht: ${c}`} tone='warning' />
          ))}
        </Group>
      ) : (
        <Box>
          <Text className='text-label uppercase tracking-label text-secondary'>
            Plani i pagesave
          </Text>
          <SegmentedControl
            mt='xs'
            disabled={!edit}
            value={plan.map((s) => s.shareBp).join('-')}
            onChange={(v) => {
              const shares = v.split('-').map(Number);
              update((d) => ({
                ...d,
                paymentPlan: shares.map((shareBp, i) => ({
                  shareBp,
                  label: i === 0 ? 'Kësti 1, avans' : `Kësti ${i + 1}`,
                  trigger:
                    d.paymentPlan[i]?.trigger ??
                    view.options.paymentTriggers[i] ??
                    '',
                })),
              }));
            }}
            data={view.options.paymentPlans.map((p) => ({
              value: p.shares.join('-'),
              label: p.shares.map((x) => x / 100).join(' · '),
            }))}
          />
          <Box className='mt-2 divide-y divide-line'>
            {plan.map((s, i) => (
              <Group key={i} justify='space-between' className='py-2'>
                <Text className='text-sub'>
                  {s.label} · {fmtBpLimit(s.shareBp)} · {s.trigger}
                </Text>
                {seeCost && (
                  <Text className='text-sub font-semibold tabular-nums'>
                    {fmtEur(evaluation.price.instalmentsCents[i] ?? 0, 2)}
                  </Text>
                )}
              </Group>
            ))}
          </Box>

          <Box className='mt-4 grid gap-3 sm:grid-cols-2'>
            <Box>
              <NumberInput
                label='Vlefshmëria e ofertës (ditë)'
                value={draft.validityDays}
                min={1}
                max={365}
                disabled={!edit}
                onChange={(v) =>
                  typeof v === 'number' &&
                  update((d) => ({ ...d, validityDays: v }))
                }
              />
              <Text className='mt-1 text-caption text-secondary'>
                deri më {fmtDate(addDays(today, draft.validityDays))}, nga dita
                e dërgimit
              </Text>
            </Box>
            <Box>
              <NumberInput
                label='Afati i realizimit (javë)'
                value={draft.deliveryWeeks}
                min={1}
                max={104}
                disabled={!edit}
                onChange={(v) =>
                  typeof v === 'number' &&
                  update((d) => ({ ...d, deliveryWeeks: v }))
                }
              />
              <Text className='mt-1 text-caption text-secondary'>
                {draft.deliveryNote ?? ''}
              </Text>
            </Box>
            <Box>
              <NumberInput
                label='Garancia e punimeve (vjet)'
                value={draft.workmanshipWarrantyYears}
                min={0}
                max={30}
                disabled={!edit}
                onChange={(v) =>
                  typeof v === 'number' &&
                  update((d) => ({ ...d, workmanshipWarrantyYears: v }))
                }
              />
              <Text className='mt-1 text-caption text-secondary'>
                garancitë e pajisjeve sipas prodhuesit
              </Text>
            </Box>
            <ValueBox
              label='TVSH'
              value={fmtBpLimit(draft.vatBp)}
              note='shtohet mbi çmimin'
            />
          </Box>

          <Box className='mt-4 grid gap-4 sm:grid-cols-2'>
            <TextList
              title='Përfshihet'
              items={draft.inclusions}
              edit={edit}
              onChange={(inclusions) => update((d) => ({ ...d, inclusions }))}
            />
            <TextList
              title='Nuk përfshihet'
              items={draft.exclusions}
              edit={edit}
              onChange={(exclusions) => update((d) => ({ ...d, exclusions }))}
            />
          </Box>
          {draft.conditions.length > 0 && (
            <Box mt='md'>
              <Text className='text-label uppercase tracking-label text-secondary'>
                Kushtet
              </Text>
              {draft.conditions.map((c) => (
                <Text key={c} className='text-sub'>
                  Kusht: {c}
                </Text>
              ))}
            </Box>
          )}
        </Box>
      )}
    </OfferPart>
  );
};

const TextList = ({
  title,
  items,
  edit,
  onChange,
}: {
  title: string;
  items: string[];
  edit: boolean;
  onChange: (items: string[]) => void;
}) => {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (!t) return;
    onChange([...items, t]);
    setText('');
  };
  return (
    <Box>
      <Text className='text-label uppercase tracking-label text-secondary'>
        {title}
      </Text>
      <Box className='mt-1 divide-y divide-line'>
        {items.map((it, i) => (
          <Group
            key={`${it}-${i}`}
            justify='space-between'
            wrap='nowrap'
            className='py-1.5'
          >
            <Text className='text-sub'>{it}</Text>
            {edit && (
              <ActionIcon
                variant='subtle'
                color='neutral'
                size='sm'
                aria-label={`Hiq «${it}»`}
                onClick={() => onChange(items.filter((_, j) => j !== i))}
              >
                <IconX size={14} />
              </ActionIcon>
            )}
          </Group>
        ))}
        {!items.length && (
          <Text className='py-1.5 text-sub text-secondary'>—</Text>
        )}
      </Box>
      {edit && (
        <Group gap='xs' mt='xs' wrap='nowrap'>
          <TextInput
            size='xs'
            className='flex-1'
            placeholder='Shkruaj…'
            aria-label={`${title}: shto`}
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <Button
            size='xs'
            variant='light'
            onClick={add}
            disabled={!text.trim()}
          >
            Shto
          </Button>
        </Group>
      )}
    </Box>
  );
};
