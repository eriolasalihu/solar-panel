import { Box, Checkbox, Group, Text, Textarea } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useState } from 'react';
import { FormModal } from '@/components/common';
import { useOfertatMe, useSendOffer } from '../queries';
import type { OfferWork } from '../hooks/useOfferWork';
import type { OfferView } from '../api/ofertat';
import { addDays, fmtDate, fmtEur } from '../shared/ofertat-format';
import { ResultPill } from './OfferParts';
import { DOC_CONDITION_TEXT } from './offerText';

/** "Dërgo për miratim" (8.6): what is outside, to whom, the reason. */
const SendModal = ({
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
  const { me } = useOfertatMe();
  const send = useSendOffer(view.offer.id);
  const [reason, setReason] = useState('');
  const [expects, setExpects] = useState<string | null>(null);
  const [accept, setAccept] = useState(false);
  const draft = work.draft!;
  const e = work.evaluation!;
  const summary = work.summary!;
  const limits = work.context!.limits;
  const missing = limits.requiredDocuments.filter(
    (k) => !work.context!.documents[k],
  );
  const level2 = summary.route === 'shkalla_2';
  const editors = new Set([view.offer.preparedBy.id, me.user.id]);
  const deciders = view.owners.filter((o) => !editors.has(o.id));
  const first = (n: string) => n.split(' ')[0];
  const today = new Date().toISOString().slice(0, 10);
  const until = addDays(today, draft.validityDays);
  const rule = level2
    ? deciders.length < view.owners.length
      ? `Të dy pronarët, por njëri është autori: vendos ${deciders.map((o) => first(o.fullName)).join(' ')} vetëm.`
      : `Të dy pronarët. Marzha është nën dysheme ose vlera kalon ${limits.valueLevel2Cents !== null ? fmtEur(limits.valueLevel2Cents, 0) : 'kufirin'}.`
    : `Një pronar. ${work.open.some((c) => c.result === 'deshton' || c.result === 'mungon') ? 'Një kontroll nuk kalon' : 'Vlera kalon kufirin e inxhinierit'}${limits.valueLevel2Cents !== null ? ` dhe vlera është nën ${fmtEur(limits.valueLevel2Cents, 0)}` : ''}. Vendos i pari që e hap, tjetri njoftohet.`;
  const close = () => {
    setReason('');
    setExpects(null);
    setAccept(false);
    onClose();
  };

  return (
    <FormModal
      opened={opened}
      onClose={close}
      title='Dërgo për miratim'
      size='lg'
      submitLabel='Dërgo për miratim'
      cancelLabel='Anulo'
      loading={send.isPending}
      disabled={!reason.trim() || (missing.length > 0 && !accept)}
      summary='Pas dërgimit, oferta mbyllet për ndryshime derisa pronari të vendosë. Çdo ndryshim e kthen në Draft.'
      onSubmit={(ev) => {
        ev.preventDefault();
        send.mutate(
          {
            versionId: view.version.id,
            reason: reason.trim(),
            clientExpectsBy: expects,
            acceptCondition: accept,
          },
          { onSuccess: close },
        );
      }}
    >
      <Text className='text-sub text-secondary'>
        {view.offer.number} · v{view.version.versionNo} ·{' '}
        {draft.siteName || 'Pa emër'}
        {view.can.seeCost ? ` · ${fmtEur(e.price.priceCents, 2)} pa TVSH` : ''}
      </Text>

      <Text className='mt-4 text-label uppercase tracking-label text-secondary'>
        Pse kërkon miratim
      </Text>
      <Box className='mt-1 divide-y divide-line rounded-tile ring-1 ring-line'>
        {work.open.map((c) => (
          <Group
            key={c.key}
            justify='space-between'
            wrap='nowrap'
            align='flex-start'
            className='px-3 py-2'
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

      <Text className='mt-4 text-label uppercase tracking-label text-secondary'>
        Kujt i shkon
      </Text>
      <Text className='mt-1 text-sub'>{rule}</Text>
      <Text className='text-sub font-semibold'>
        {level2 ? '' : 'Cilido pronar: '}
        {deciders.map((o) => first(o.fullName)).join(level2 ? ' dhe ' : ', ') ||
          'Asnjë pronar nuk mund ta miratojë.'}
      </Text>

      <Textarea
        mt='md'
        label='Arsyetimi (i detyrueshëm)'
        placeholder='Pse duhet të dalë kështu, çfarë fitojmë, çfarë mund të ulet…'
        autosize
        minRows={3}
        maxLength={2000}
        value={reason}
        onChange={(ev) => setReason(ev.currentTarget.value)}
        data-autofocus
      />
      <DateInput
        mt='sm'
        label='Klienti e pret ofertën deri më'
        description='radhitet më lart në listën e pronarit'
        valueFormat='D MMM YYYY'
        clearable
        value={expects}
        onChange={(v) => setExpects(v ? String(v).slice(0, 10) : null)}
      />
      <Box className='mt-3 rounded-tile bg-surface-muted p-3'>
        <Text className='text-sub font-semibold'>Miratimi vlen</Text>
        <Text className='text-sub text-secondary'>
          Deri në skadimin e ofertës {fmtDate(until)}, vetëm për versionin v
          {view.version.versionNo}.
        </Text>
      </Box>
      {missing.length > 0 && (
        <Checkbox
          mt='sm'
          checked={accept}
          onChange={(ev) => setAccept(ev.currentTarget.checked)}
          label={`Shto kushtin në ofertë: ${missing.map((k) => DOC_CONDITION_TEXT[k]).join(' ')}`}
        />
      )}
    </FormModal>
  );
};

export default SendModal;
