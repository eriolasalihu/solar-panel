import {
  Anchor,
  Box,
  Button,
  Group,
  Text,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Callout,
  Card,
  cx,
  DpPageHeader,
  EmptyState,
  PageLoader,
  TagPill,
} from '@/components/common';
import { useIsMobile } from '@/hooks';
import { getApiErrorMessage } from '@/utils';
import type { ApprovalDecision, DecisionView } from '../api/ofertat';
import { OfertatGate, RadioDot, ResultPill, TD, TH, TR } from '../components';
import { DECISION_LABELS, when } from '../components/offerText';
import { useDecide, useDecision } from '../queries';
import { offerPath } from '../routes';
import { fmtDate } from '../shared/ofertat-format';

/** "Vendimi i pronarit" (8.7): why it is with you, the cost, the decision. */
const DecisionPage = () => {
  const { id } = useParams();
  return (
    <OfertatGate>
      <Decision id={Number(id)} />
    </OfertatGate>
  );
};

const Decision = ({ id }: { id: number }) => {
  const query = useDecision(id);
  const mobile = useIsMobile();
  if (query.isPending) return <PageLoader />;
  if (query.isError || !query.data) {
    return (
      <EmptyState title='Vendimi nuk u hap' className='mt-10'>
        {getApiErrorMessage(query.error)}
      </EmptyState>
    );
  }
  return mobile ? (
    <PhoneDecision v={query.data} />
  ) : (
    <DeskDecision v={query.data} />
  );
};

const first = (n: string) => n.split(' ')[0];

const Label = ({ children }: { children: string }) => (
  <Text className='text-label uppercase tracking-label text-secondary'>
    {children}
  </Text>
);

// ---------- shared parts ----------

const WhyHere = ({ v, link }: { v: DecisionView; link: boolean }) => (
  <Card>
    <Text className='text-title font-bold'>Pse është te ti</Text>
    <Text className='mb-2 text-sub text-secondary'>
      Oferta ka dalë jashtë kufijve të rojës. Pa vendimin tënd nuk dërgohet.
    </Text>
    <Box className='divide-y divide-line'>
      {v.checks.map((c) => (
        <Group
          key={c.key}
          justify='space-between'
          wrap='nowrap'
          align='flex-start'
          className='py-2'
        >
          <Box className='min-w-0'>
            <Text className='text-sub font-semibold'>{c.title}</Text>
            {c.limitText && (
              <Text className='text-caption text-secondary'>
                Kërkohet: {c.limitText}
              </Text>
            )}
            {c.valueText && (
              <Text className='text-caption text-secondary'>
                Tani: {c.valueText}
              </Text>
            )}
          </Box>
          <ResultPill result={c.result} />
        </Group>
      ))}
    </Box>
    <Text className='mt-2 text-sub text-secondary'>
      {v.passing.count} kontrolle të tjera kalojnë, mes tyre të{' '}
      {v.passing.technical} teknike.
      {link && (
        <Anchor
          component={Link}
          to={offerPath(v.offer.id)}
          className='ml-1 font-semibold'
        >
          Shiko ofertën e plotë
        </Anchor>
      )}
    </Text>
  </Card>
);

const Reasoning = ({ v }: { v: DecisionView }) => (
  <Card>
    <Text className='text-title font-bold'>
      Arsyetimi i {first(v.sentBy.fullName)}t
    </Text>
    <Text className='mt-2 text-body italic'>«{v.reason}»</Text>
    <Text className='mt-2 text-caption text-secondary'>
      {first(v.sentBy.fullName)} · {when(v.sentAt)}
      {v.clientExpectsBy
        ? ` · klienti e pret ofertën deri më ${fmtDate(v.clientExpectsBy, false)}`
        : ''}
    </Text>
  </Card>
);

/** What was decided so far, and why this user cannot decide (if so). */
const Decided = ({ v }: { v: DecisionView }) => {
  const done = v.approvals.filter((a) => a.decision);
  return (
    <>
      {done.map((a) => (
        <Callout
          key={a.id}
          tone={a.decision === 'RETURNED' ? 'warning' : 'success'}
          title={`${a.approver ? first(a.approver.fullName) : 'Pronari'} ${a.decisionText ?? ''}`}
        >
          {a.decidedAt ? `${when(a.decidedAt)}. ` : ''}
          {a.decisionReason ? `«${a.decisionReason}»` : ''}
          {a.conditionText ? ` Kusht: ${a.conditionText}` : ''}
        </Callout>
      ))}
      {v.whyNot && (
        <Callout tone='info' title={v.whyNot}>
          Faqja shihet vetëm për lexim.
        </Callout>
      )}
    </>
  );
};

/** Reason, condition and the submit; the choice is the caller's. */
const useDecisionForm = (v: DecisionView) => {
  const navigate = useNavigate();
  const decide = useDecide(v.offer.id);
  const [reason, setReason] = useState('');
  const [condition, setCondition] = useState('');
  const submit = (decision: ApprovalDecision) =>
    decide.mutate(
      {
        versionId: v.version.id,
        decision,
        reason: reason.trim(),
        condition:
          decision === 'APPROVED_CONDITION' ? condition.trim() || null : null,
      },
      { onSuccess: () => void navigate(offerPath(v.offer.id)) },
    );
  return { decide, reason, setReason, condition, setCondition, submit };
};

// ---------- desktop ----------

const DeskDecision = ({ v }: { v: DecisionView }) => (
  <Box>
    <Anchor
      component={Link}
      to={offerPath(v.offer.id)}
      className='mb-2 inline-flex items-center gap-1 text-sub'
    >
      <IconArrowLeft size={14} /> {v.offer.number}
    </Anchor>
    <DpPageHeader
      eyebrow='Vendim: oferta jashtë kufijve'
      title={`${v.offer.number} · v${v.version.versionNo} · ${v.offer.siteName || 'Pa emër'}`}
      description={`${v.numbers.kwpText} · ${v.numbers.priceText} pa TVSH · dërguar nga ${first(v.sentBy.fullName)} ${when(v.sentAt)}`}
      action={
        <Group gap='xs'>
          <TagPill
            label={v.who.level === 2 ? 'Të dy pronarët' : 'Një pronar'}
            tone='warning'
          />
          {v.isDemo && <TagPill label='Të dhëna demo' tone='neutral' />}
        </Group>
      }
    />
    <Box className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]'>
      <Box className='flex min-w-0 flex-col gap-4'>
        <WhyHere v={v} link />
        <CostCard v={v} />
        {v.similar.length > 0 && <SimilarCard v={v} />}
        <Reasoning v={v} />
      </Box>
      <Box className='flex flex-col gap-4'>
        <Decided v={v} />
        <DecideCard v={v} />
        <WhatIfCard v={v} />
        <WhoCard v={v} />
      </Box>
    </Box>
  </Box>
);

const CostCard = ({ v }: { v: DecisionView }) => (
  <Card>
    <Text className='text-title font-bold'>Nga vjen çmimi</Text>
    <Text className='mb-2 text-sub text-secondary'>
      Kostoja sipas grupeve, si pjesë e çmimit të ofertës. E shohin vetëm rolet
      me qasje në kosto.
    </Text>
    <Box className='-mx-1 overflow-x-auto'>
      <table className='w-full border-collapse'>
        <thead>
          <tr className='border-b border-line'>
            <th className={TH}>Grupi i kostos</th>
            <th className={cx(TH, 'text-right')}>Kosto</th>
            <th className={cx(TH, 'text-right')}>Për Wp</th>
            <th className={cx(TH, 'text-right')}>Pjesa e çmimit</th>
          </tr>
        </thead>
        <tbody>
          {v.costRows.map((r) => (
            <tr key={r.key} className={TR}>
              <td className={TD}>{r.label}</td>
              <td className={cx(TD, 'text-right tabular-nums')}>
                {r.costText}
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>
                {r.perWpText}
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>
                {r.shareText}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
    <Box className='mt-3 flex flex-col gap-1 border-t border-line pt-3 text-sub'>
      <Group justify='space-between'>
        <Text className='text-sub'>Kosto gjithsej</Text>
        <Text className='text-sub tabular-nums'>
          {v.numbers.costText} · {v.numbers.costPerWpText}
        </Text>
      </Group>
      <Group justify='space-between'>
        <Text className='text-sub'>Fitimi</Text>
        <Text className='text-sub tabular-nums'>
          {v.numbers.profitText} · {v.numbers.marginText} e çmimit
        </Text>
      </Group>
      <Group justify='space-between'>
        <Text className='text-sub font-bold'>Çmimi i ofertës, pa TVSH</Text>
        <Text className='text-sub font-bold tabular-nums'>
          {v.numbers.priceText} · {v.numbers.perWpText}
        </Text>
      </Group>
    </Box>
  </Card>
);

const SimilarCard = ({ v }: { v: DecisionView }) => (
  <Card>
    <Text className='text-title font-bold'>
      Oferta të ngjashme {v.offer.typeLabel === 'Tokë' ? 'në tokë' : 'në kulm'}
    </Text>
    <Text className='mb-2 text-sub text-secondary'>
      Për krahasim: çfarë çmimi dhe marzhe kanë pasur ofertat e fundit.
    </Text>
    <Box className='-mx-1 overflow-x-auto'>
      <table className='w-full border-collapse'>
        <thead>
          <tr className='border-b border-line'>
            <th className={TH}>Projekti</th>
            <th className={cx(TH, 'text-right')}>Fuqia</th>
            <th className={cx(TH, 'text-right')}>Çmimi për Wp</th>
            <th className={cx(TH, 'text-right')}>Marzha</th>
            <th className={TH}>Gjendja</th>
          </tr>
        </thead>
        <tbody>
          {v.similar.map((s) => (
            <tr key={s.id} className={TR}>
              <td className={TD}>
                <Anchor
                  component={Link}
                  to={offerPath(s.id)}
                  className='text-sub font-semibold'
                >
                  {s.siteName || 'Pa emër'}
                </Anchor>
                <Text className='text-caption text-secondary'>{s.number}</Text>
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>{s.kwpText}</td>
              <td className={cx(TD, 'text-right tabular-nums')}>
                {s.perWpText ?? '—'}
              </td>
              <td className={cx(TD, 'text-right tabular-nums')}>
                {s.marginText ?? '—'}
              </td>
              <td className={TD}>{s.statusLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  </Card>
);

const CHOICES: ApprovalDecision[] = [
  'APPROVED_EXCEPTION',
  'APPROVED_CONDITION',
  'RETURNED',
];

const DecideCard = ({ v }: { v: DecisionView }) => {
  const f = useDecisionForm(v);
  const [choice, setChoice] = useState<ApprovalDecision>('APPROVED_EXCEPTION');
  const can = v.can.decide;
  const author = first(v.sentBy.fullName);
  const approve =
    choice === 'APPROVED_CONDITION'
      ? 'APPROVED_CONDITION'
      : 'APPROVED_EXCEPTION';
  const noReason = !f.reason.trim();
  return (
    <Card>
      <Text className='text-title font-bold'>Vendimi yt</Text>
      <Box className='mt-2 flex flex-col gap-2'>
        {CHOICES.map((c) => (
          <UnstyledButton
            key={c}
            disabled={!can}
            onClick={() => setChoice(c)}
            className={cx(
              'flex items-start gap-3 rounded-tile p-3 text-left ring-1',
              choice === c && can
                ? 'bg-primary-soft ring-primary'
                : 'ring-line',
              !can && 'opacity-60',
            )}
          >
            <RadioDot on={choice === c && can} />
            <Box>
              <Text className='text-sub font-semibold'>
                {DECISION_LABELS[c].title}
              </Text>
              <Text className='text-caption text-secondary'>
                {c === 'RETURNED'
                  ? `Kthehet te ${author} me komentin tënd.`
                  : DECISION_LABELS[c].text}
              </Text>
            </Box>
          </UnstyledButton>
        ))}
      </Box>
      <Textarea
        mt='md'
        label='Arsyeja ose komenti (i detyrueshëm)'
        autosize
        minRows={3}
        maxLength={2000}
        disabled={!can}
        value={f.reason}
        onChange={(e) => f.setReason(e.currentTarget.value)}
      />
      {choice === 'APPROVED_CONDITION' && can && (
        <TextInput
          mt='sm'
          label='Kushti, vetëm kur miraton me kusht'
          placeholder='p.sh. avansi së paku 20%'
          maxLength={500}
          value={f.condition}
          onChange={(e) => f.setCondition(e.currentTarget.value)}
        />
      )}
      <Group mt='md' grow>
        <Button
          disabled={
            !can ||
            noReason ||
            choice === 'RETURNED' ||
            (choice === 'APPROVED_CONDITION' && !f.condition.trim())
          }
          loading={
            f.decide.isPending && f.decide.variables?.decision !== 'RETURNED'
          }
          onClick={() => f.submit(approve)}
        >
          Mirato
        </Button>
        <Button
          variant='default'
          disabled={!can || noReason || choice !== 'RETURNED'}
          loading={
            f.decide.isPending && f.decide.variables?.decision === 'RETURNED'
          }
          onClick={() => f.submit('RETURNED')}
        >
          Kthe
        </Button>
      </Group>
      <Text className='mt-3 text-caption text-secondary'>
        {v.validNote} Vendimi shkruhet te Gjurmët.
      </Text>
    </Card>
  );
};

const WhatIfCard = ({ v }: { v: DecisionView }) => {
  const w = v.whatIf;
  const rows: [string, string | null][] = [
    [
      'Çmimi që kalon pa përjashtim',
      w.passingText
        ? `${w.passingText}${w.differenceText ? ` (${w.differenceText})` : ''}`
        : null,
    ],
    ['Ose kosto më e ulët për', w.costCutText],
    ['Çmimi standard', w.standardText],
    ['Dyshemeja', w.floorText],
  ];
  return (
    <Card>
      <Text className='text-title font-bold'>Çfarë nëse</Text>
      <Text className='mb-2 text-sub text-secondary'>
        Sa larg është oferta nga kufiri.
      </Text>
      <Box className='flex flex-col gap-2'>
        {rows
          .filter((r): r is [string, string] => r[1] !== null)
          .map(([label, text]) => (
            <Box key={label}>
              <Label>{label}</Label>
              <Text className='text-sub tabular-nums'>{text}</Text>
            </Box>
          ))}
      </Box>
    </Card>
  );
};

const WhoCard = ({ v }: { v: DecisionView }) => (
  <Card>
    <Text className='text-title font-bold'>Kush vendos</Text>
    <Text className='mt-1 text-sub'>{v.who.rule}</Text>
    <Text className='mt-2 text-sub text-secondary'>
      Pret që nga {when(v.who.waitingSince)} · afati i përgjigjes{' '}
      {fmtDate(v.who.deadline, false)} ({v.who.answerWorkingDays} ditë pune)
    </Text>
    {v.who.late && (
      <Box className='mt-2'>
        <TagPill label='Ka kaluar afati' tone='danger' />
      </Box>
    )}
  </Card>
);

// ---------- phone ----------

const PhoneDecision = ({ v }: { v: DecisionView }) => {
  const f = useDecisionForm(v);
  const can = v.can.decide;
  const noReason = !f.reason.trim();
  return (
    <Box className='flex flex-col gap-3 pb-28'>
      <Group justify='space-between'>
        <Text className='text-title font-bold'>Vendim për ofertë</Text>
        {v.isDemo && <TagPill label='Të dhëna demo' tone='neutral' />}
      </Group>
      <Card>
        <Text className='text-caption text-secondary'>
          {v.offer.number} · v{v.version.versionNo} · nga{' '}
          {first(v.sentBy.fullName)}, {when(v.sentAt).replace(' në', '')}
        </Text>
        <Text className='mt-1 text-title font-bold'>
          {v.offer.siteName || 'Pa emër'}
        </Text>
        <Text className='text-sub text-secondary'>
          {[v.offer.roofLabel ?? v.offer.typeLabel, v.numbers.kwpText].join(
            ' · ',
          )}
        </Text>
        <Text className='mt-2 text-display font-bold tabular-nums'>
          {v.numbers.priceText}
        </Text>
        <Box className='mt-2 grid grid-cols-3 gap-2'>
          {(
            [
              ['Për Wp', v.numbers.perWpText],
              ['Marzha', v.numbers.marginText],
              ['Zbritja', v.numbers.discountText],
            ] as const
          ).map(([l, t]) => (
            <Box key={l}>
              <Label>{l}</Label>
              <Text className='text-sub font-semibold tabular-nums'>{t}</Text>
            </Box>
          ))}
        </Box>
      </Card>
      <Decided v={v} />
      <WhyHere v={v} link={false} />
      <Reasoning v={v} />
      <Card>
        <Text className='text-title font-bold'>Çfarë nëse</Text>
        {v.whatIf.passingText && (
          <Text className='mt-1 text-sub'>
            Çmimi që kalon {v.whatIf.passingText.split(' · ')[0]}
          </Text>
        )}
        {v.whatIf.costCutText && (
          <Text className='text-sub'>
            Ose kosto më e ulët për {v.whatIf.costCutText}
          </Text>
        )}
      </Card>
      {can && (
        <Textarea
          label='Arsyeja jote (e detyrueshme)'
          autosize
          minRows={3}
          maxLength={2000}
          value={f.reason}
          onChange={(e) => f.setReason(e.currentTarget.value)}
        />
      )}
      {can && (
        <Box className='fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface p-3 pb-[calc(env(safe-area-inset-bottom)+12px)]'>
          <Group grow>
            <Button
              variant='default'
              disabled={noReason}
              loading={
                f.decide.isPending &&
                f.decide.variables?.decision === 'RETURNED'
              }
              onClick={() => f.submit('RETURNED')}
            >
              Kthe
            </Button>
            <Button
              disabled={noReason}
              loading={
                f.decide.isPending &&
                f.decide.variables?.decision !== 'RETURNED'
              }
              onClick={() => f.submit('APPROVED_EXCEPTION')}
            >
              Mirato si përjashtim
            </Button>
          </Group>
        </Box>
      )}
    </Box>
  );
};

export default DecisionPage;
