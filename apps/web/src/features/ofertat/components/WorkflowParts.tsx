import {
  Anchor,
  Box,
  Button,
  Group,
  Select,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconCheck,
  IconCircleCheck,
  IconDownload,
  IconFileText,
  IconShieldCheck,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Callout, Card, cx, FormModal, IconTile } from '@/components/common';
import { apiFileUrl } from '@/utils';
import type { OfferView, RefusalReason } from '../api/ofertat';
import {
  useCancelOffer,
  useClientAnswer,
  useCreatePdf,
  useMarkSent,
  useNewVersion,
} from '../queries';
import { decisionPath } from '../routes';
import { fmtDate } from '../shared/ofertat-format';
import { clock, REFUSAL_OPTIONS, when } from './offerText';
import { TD, TH, TR } from './uiText';

// "Oferta e miratuar · PDF dhe dërgimi" (8.9): the approval line, the PDF,
// the versions, what acceptance sets off, sending, the client's answer and
// the offer's trail.

/** "Edoni e miratoi sot në 14:20. Arsyeja: «…». Miratimi vlen …" */
export const ApprovalLine = ({ view }: { view: OfferView }) => {
  const w = view.workflow;
  const decided = w.approvals.filter((a) => a.decision);
  const status = view.offer.status;
  if (status === 'PRET_MIRATIM') {
    const a = w.approvals[0];
    return (
      <Callout tone='warning' title='Pret miratim'>
        {a ? `${a.askedBy.split(' ')[0]} e dërgoi ${when(a.askedAt)}.` : ''}{' '}
        {decided.length > 0 &&
          decided
            .map((d) => `${d.approver?.split(' ')[0]} ${d.decisionText}.`)
            .join(' ')}{' '}
        Oferta është e mbyllur për ndryshime derisa pronari të vendosë.
        {w.can.seeDecision && (
          <Anchor
            component={Link}
            to={decisionPath(view.offer.id)}
            className='ml-1 font-semibold'
          >
            {w.can.decide ? 'Vendos tani' : 'Shiko vendimin'}
          </Anchor>
        )}
      </Callout>
    );
  }
  if (!decided.length) {
    if (w.pdf && ['E_MIRATUAR', 'E_DERGUAR', 'E_PRANUAR'].includes(status)) {
      return (
        <Callout tone='success' icon={IconCircleCheck} title='Pa miratim'>
          Të gjitha kontrollet kalojnë. Oferta del pa miratim.
        </Callout>
      );
    }
    return null;
  }
  const valid = decided[0]?.validUntil;
  return (
    <Callout
      tone={
        decided.some((d) => d.decision === 'RETURNED') ? 'warning' : 'success'
      }
      icon={IconShieldCheck}
    >
      {decided.map((d) => (
        <span key={d.id}>
          {d.approver?.split(' ')[0]} {d.decisionText}{' '}
          {d.decidedAt ? when(d.decidedAt) : ''}.
          {d.decisionReason ? ` Arsyeja: «${d.decisionReason}».` : ''}
          {d.conditionText ? ` Kusht: ${d.conditionText}` : ''}{' '}
        </span>
      ))}
      {valid && decided.every((d) => d.decision !== 'RETURNED')
        ? `Miratimi vlen vetëm për v${view.version.versionNo}, deri më ${fmtDate(valid)}.`
        : ''}
    </Callout>
  );
};

/** "Oferta PDF · v2": how the client sees it, and the download. */
export const PdfCard = ({ view }: { view: OfferView }) => {
  const pdf = view.workflow.pdf;
  return (
    <Card>
      <Group justify='space-between' wrap='nowrap' mb='xs'>
        <Box>
          <Text className='text-title font-bold'>
            Oferta PDF · v{view.version.versionNo}
          </Text>
          <Text className='text-sub text-secondary'>
            Kështu e sheh klienti. Teksti vjen nga shablloni i ofertës. Çmimet
            vijnë vetëm nga oferta e miratuar.
          </Text>
        </Box>
        {pdf && (
          <Button
            component='a'
            href={apiFileUrl(pdf.url)}
            download={pdf.name}
            variant='default'
            leftSection={<IconDownload size={16} />}
          >
            Shkarko PDF
          </Button>
        )}
      </Group>
      {pdf ? (
        <Box
          component='iframe'
          title={pdf.name}
          src={apiFileUrl(pdf.url)}
          className='h-[560px] w-full rounded-tile bg-surface-muted ring-1 ring-line'
        />
      ) : (
        <Text className='rounded-tile bg-surface-muted p-4 text-sub text-secondary'>
          PDF-ja krijohet kur roja kalon ose pasi pronari e miraton. Deri
          atëherë, «Shiko si del PDF-ja» e tregon pa e ruajtur.
        </Text>
      )}
    </Card>
  );
};

/** "Versionet": every version with its price and the guard's result. */
export const VersionsCard = ({ view }: { view: OfferView }) => {
  const seeCost = view.can.seeCost;
  return (
    <Card>
      <Text className='text-title font-bold'>Versionet</Text>
      <Text className='mb-2 text-sub text-secondary'>
        Çdo ndryshim i çmimit, sasive, zbritjes, kushteve ose pajisjeve krijon
        version të ri. Miratimi nuk kalon te versioni i ri.
      </Text>
      <Box className='-mx-1 overflow-x-auto'>
        <table className='w-full border-collapse'>
          <thead>
            <tr className='border-b border-line'>
              <th className={TH}>Versioni</th>
              {seeCost && <th className={TH}>Çmimi pa TVSH</th>}
              {seeCost && <th className={TH}>Marzha</th>}
              <th className={TH}>Roja</th>
              <th className={TH}>Gjendja</th>
            </tr>
          </thead>
          <tbody>
            {view.workflow.versions.map((v) => (
              <tr key={v.id} className={cx(TR, v.current && 'bg-primary-soft')}>
                <td className={TD}>
                  <Text className='text-sub font-bold'>v{v.versionNo}</Text>
                  <Text className='text-caption text-secondary'>
                    {v.date ? fmtDate(v.date, false) : ''}
                  </Text>
                </td>
                {seeCost && (
                  <td className={cx(TD, 'tabular-nums')}>
                    <Text className='text-sub font-semibold'>
                      {v.priceText}
                    </Text>
                    <Text className='text-caption text-secondary'>
                      {v.perWpText}
                    </Text>
                  </td>
                )}
                {seeCost && (
                  <td className={cx(TD, 'tabular-nums')}>
                    {v.marginText ?? '—'}
                  </td>
                )}
                <td className={TD}>
                  <Text
                    className={cx(
                      'text-sub',
                      v.route === 'bllokuar'
                        ? 'text-danger-fg'
                        : v.route === 'shkalla_0'
                          ? 'text-success-fg'
                          : 'text-warning-fg',
                    )}
                  >
                    {v.roja}
                  </Text>
                </td>
                <td className={TD}>
                  <Text className='text-sub'>{v.state}</Text>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
    </Card>
  );
};

/** "Kur klienti e pranon": what an accepted offer sets off (section 10). */
export const WhenAcceptedCard = () => (
  <Card muted>
    <Text className='text-sub font-bold'>Kur klienti e pranon</Text>
    <Text className='mb-2 text-sub text-secondary'>
      Oferta e pranuar bëhet baza e projektit.
    </Text>
    {[
      ['Projektet', 'projekti kalon në fazën 2, Oferta & kontrata.'],
      ['Paratë', 'kostot e ofertës bëhen buxheti i projektit, sipas grupeve.'],
      ['Financa', 'plani i pagesave bëhet këstet e kontratës.'],
      ['Stoku', 'lista e materialit hap kërkesën e stokut pas kontratës.'],
    ].map(([k, v]) => (
      <Group
        key={k}
        gap={6}
        wrap='nowrap'
        align='flex-start'
        className='py-0.5'
      >
        <IconCheck size={16} className='mt-0.5 shrink-0 text-success-fg' />
        <Text className='text-sub'>
          <b>{k}:</b> {v}
        </Text>
      </Group>
    ))}
  </Card>
);

/** "Dërgimi": create the PDF, record the sending, a new version, cancel. */
export const SendingCard = ({ view }: { view: OfferView }) => {
  const w = view.workflow;
  const id = view.offer.id;
  const createPdf = useCreatePdf(id);
  const newVersion = useNewVersion(id);
  const [sending, setSending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const expired = view.offer.status === 'E_SKADUAR';
  const valid = view.offer.validUntil;
  return (
    <Card>
      <Text className='text-title font-bold'>Dërgimi</Text>
      {w.pdf?.sentTo && (
        <Text className='mt-1 text-sub text-secondary'>
          Iu dërgua {w.pdf.sentTo}
          {w.pdf.sentAt ? ` më ${fmtDate(w.pdf.sentAt)}` : ''}
          {w.pdf.sentBy ? ` nga ${w.pdf.sentBy.split(' ')[0]}` : ''}.
        </Text>
      )}
      <Box className='mt-3 flex flex-col gap-2'>
        {w.can.createPdf && (
          <Button
            size='md'
            leftSection={<IconFileText size={16} />}
            loading={createPdf.isPending}
            onClick={() => createPdf.mutate(view.version.id)}
          >
            Krijo ofertën PDF
          </Button>
        )}
        {w.can.markSent && (
          <Button size='md' onClick={() => setSending(true)}>
            Dërgo klientit
          </Button>
        )}
      </Box>
      {valid && (
        <Text className='mt-2 text-sub text-secondary'>
          Vlen deri {fmtDate(valid)} · {view.draft.validityDays} ditë
        </Text>
      )}
      {w.can.newVersion && (
        <Box className='mt-3 border-t border-line pt-3'>
          <Text className='text-sub text-secondary'>
            {expired
              ? 'Oferta skadoi. «Dërgo përsëri» hap një version të ri me kostot e sotme dhe një afat të ri; roja e kontrollon përsëri.'
              : 'Çdo ndryshim e anulon miratimin. Versioni i ri kalon përsëri nëpër rojë dhe, nëse dështon, përsëri te pronari.'}
          </Text>
          <Button
            mt='xs'
            variant='default'
            loading={newVersion.isPending}
            onClick={() => newVersion.mutate(view.version.id)}
          >
            {expired ? 'Dërgo përsëri' : 'Version i ri'}
          </Button>
        </Box>
      )}
      {w.can.cancel && (
        <Anchor
          component='button'
          type='button'
          className='mt-3 block text-sub'
          c='var(--ds-danger-fg)'
          onClick={() => setCancelling(true)}
        >
          Anulo ofertën
        </Anchor>
      )}
      <MarkSentModal
        opened={sending}
        onClose={() => setSending(false)}
        id={id}
      />
      <CancelModal
        opened={cancelling}
        onClose={() => setCancelling(false)}
        id={id}
      />
    </Card>
  );
};

const today = () => new Date().toISOString().slice(0, 10);

const MarkSentModal = ({
  opened,
  onClose,
  id,
}: {
  opened: boolean;
  onClose: () => void;
  id: number;
}) => {
  const sent = useMarkSent(id);
  const [to, setTo] = useState('');
  const [on, setOn] = useState<string | null>(today());
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Dërgo klientit'
      size='md'
      submitLabel='Shëno si të dërguar'
      loading={sent.isPending}
      disabled={!to.trim()}
      summary='Shkarko PDF-në dhe dërgoja klientit. Këtu shënohet kujt dhe kur.'
      onSubmit={(e) => {
        e.preventDefault();
        sent.mutate({ sentTo: to.trim(), sentOn: on }, { onSuccess: onClose });
      }}
    >
      <TextInput
        label='Email i klientit ose kujt iu dha'
        value={to}
        onChange={(e) => setTo(e.currentTarget.value)}
        data-autofocus
      />
      <DateInput
        mt='sm'
        label='Data e dërgimit'
        valueFormat='D MMM YYYY'
        value={on}
        onChange={(v) => setOn(v ? String(v).slice(0, 10) : null)}
      />
    </FormModal>
  );
};

const CancelModal = ({
  opened,
  onClose,
  id,
}: {
  opened: boolean;
  onClose: () => void;
  id: number;
}) => {
  const cancel = useCancelOffer(id);
  const [note, setNote] = useState('');
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title='Anulo ofertën'
      size='md'
      submitLabel='Anulo ofertën'
      submitColor='danger'
      loading={cancel.isPending}
      disabled={!note.trim()}
      summary='Oferta nuk fshihet: mbetet në listë si e anuluar, me shënimin tënd.'
      onSubmit={(e) => {
        e.preventDefault();
        cancel.mutate(note.trim(), { onSuccess: onClose });
      }}
    >
      <Textarea
        label='Pse anulohet?'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        data-autofocus
      />
    </FormModal>
  );
};

/** "Përgjigjja e klientit" (7.6). */
export const AnswerCard = ({ view }: { view: OfferView }) => {
  const w = view.workflow;
  const [mode, setMode] = useState<'ACCEPTED' | 'REFUSED' | null>(null);
  if (!w.can.answer && !w.answer) return null;
  return (
    <Card>
      <Text className='text-title font-bold'>Përgjigjja e klientit</Text>
      {w.answer ? (
        <Text className='mt-1 text-sub'>
          {w.answer.answer === 'ACCEPTED' ? 'E pranuar' : 'E refuzuar'}
          {w.answer.answeredOn ? ` më ${fmtDate(w.answer.answeredOn)}` : ''}
          {w.answer.refusalText ? ` · ${w.answer.refusalText}` : ''}
          {w.answer.note ? ` · ${w.answer.note}` : ''}
        </Text>
      ) : (
        <>
          <Text className='mb-3 text-sub text-secondary'>
            Shënohet nga inxhinieri kur klienti përgjigjet.
          </Text>
          <Group grow>
            <Button
              leftSection={<IconCheck size={16} />}
              onClick={() => setMode('ACCEPTED')}
            >
              Shëno të pranuar
            </Button>
            <Button
              variant='default'
              leftSection={<IconX size={16} />}
              onClick={() => setMode('REFUSED')}
            >
              Shëno të refuzuar
            </Button>
          </Group>
        </>
      )}
      <AnswerModal mode={mode} onClose={() => setMode(null)} view={view} />
    </Card>
  );
};

const AnswerModal = ({
  mode,
  onClose,
  view,
}: {
  mode: 'ACCEPTED' | 'REFUSED' | null;
  onClose: () => void;
  view: OfferView;
}) => {
  const answer = useClientAnswer(view.offer.id);
  const [on, setOn] = useState<string | null>(today());
  const [reason, setReason] = useState<RefusalReason | null>(null);
  const [note, setNote] = useState('');
  const [project, setProject] = useState<string | null>(null);
  const accepted = mode === 'ACCEPTED';
  const needsProject = accepted && !view.offer.project;
  return (
    <FormModal
      opened={mode !== null}
      onClose={onClose}
      title={accepted ? 'Klienti e pranoi' : 'Klienti e refuzoi'}
      size='md'
      submitLabel={accepted ? 'Shëno të pranuar' : 'Shëno të refuzuar'}
      loading={answer.isPending}
      disabled={!accepted && !reason}
      summary={
        accepted
          ? 'Projekti kalon në fazën 2, Oferta & kontrata, nëse është ende në fazën 1.'
          : undefined
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (!mode) return;
        answer.mutate(
          {
            answer: mode,
            answeredOn: on,
            refusalReason: accepted ? null : reason,
            note: note.trim() || null,
            projectId: project ? Number(project) : null,
          },
          { onSuccess: onClose },
        );
      }}
    >
      <DateInput
        label='Data e përgjigjes'
        valueFormat='D MMM YYYY'
        value={on}
        onChange={(v) => setOn(v ? String(v).slice(0, 10) : null)}
      />
      {!accepted && (
        <Select
          mt='sm'
          label='Arsyeja e refuzimit'
          placeholder='Zgjidh arsyen'
          data={REFUSAL_OPTIONS.map((o) => ({ ...o }))}
          value={reason}
          onChange={(v) => setReason(v as RefusalReason | null)}
        />
      )}
      {needsProject && (
        <Select
          mt='sm'
          label='Projekti'
          description='Oferta nuk ka projekt ende. Lidhe me projektin e klientit.'
          placeholder='Zgjidh projektin'
          searchable
          clearable
          data={view.workflow.projects.map((p) => ({
            value: String(p.id),
            label: `${p.code} · ${p.title}`,
          }))}
          value={project}
          onChange={setProject}
        />
      )}
      <Textarea
        mt='sm'
        label='Shënim'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
    </FormModal>
  );
};

/** "Gjurmët e ofertës": every step, newest last, with the guard's lines. */
export const TrailCard = ({ view }: { view: OfferView }) => (
  <Card>
    <Text className='mb-2 text-title font-bold'>Gjurmët e ofertës</Text>
    <Box className='flex flex-col'>
      {view.workflow.events
        .filter((e) => e.kind !== 'edited' || view.can.seeCost)
        .map((e) => (
          <Group
            key={e.id}
            gap='sm'
            wrap='nowrap'
            align='flex-start'
            className='border-t border-line py-2 first:border-t-0'
          >
            <Text className='w-24 shrink-0 text-caption text-secondary tabular-nums'>
              {fmtDate(e.at.slice(0, 10), false)} · {clock(new Date(e.at))}
            </Text>
            {e.roja && (
              <IconTile icon={IconShieldCheck} size='sm' tone='primary' />
            )}
            <Text className='text-sub'>
              <b>{e.roja ? 'Roja' : e.actor.split(' ')[0]}</b> {e.text}
            </Text>
          </Group>
        ))}
    </Box>
  </Card>
);
