import { Checkbox, Modal, Select, Textarea, TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import { DayInput } from '@/components/common';
import {
  NEED_KIND_LABEL,
  NEED_STATE_LABEL,
  type FazaNeedView,
  type FazatPlan,
  type FazaView,
  type ImpactRow,
  type NeedKind,
  type NeedState,
} from '@/features/terreni/shared/terreni-fazat';
import { C, firstName, TONE, FONT } from '../look';
import {
  useAddNeed,
  useDeleteNeed,
  usePatchFaza,
  useAddCustomFaza,
  useNeedSources,
  usePatchNeed,
  useRequestChange,
} from '../queries';
import type { NeedSourceType } from '../api';
import { impactOf, impactSentence, planLastDay } from '../impact';
import { shortDay } from '../text';
import { Btn } from './ui';

const ImpactBox = ({
  rows,
  lastDay,
}: {
  rows: ImpactRow[];
  lastDay: string | null;
}) => (
  <div
    style={{
      padding: 12,
      borderRadius: 14,
      background: rows.length ? TONE.warn.bg : C.soft,
      color: rows.length ? TONE.warn.fg : C.muted,
      fontSize: 13.5,
      lineHeight: 1.45,
      fontWeight: 600,
    }}
  >
    <div
      style={{
        fontSize: 11.5,
        letterSpacing: '0.08em',
        fontWeight: 700,
        marginBottom: 4,
      }}
    >
      ÇKA TJETËR LËVIZ
    </div>
    {impactSentence(rows, lastDay)}
  </div>
);

const Shell = ({
  opened,
  onClose,
  title,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) => (
  <Modal
    opened={opened}
    onClose={onClose}
    title={title}
    radius={24}
    centered
    styles={{
      title: { fontFamily: FONT, fontSize: 19, fontWeight: 700, color: C.ink },
      body: { fontFamily: FONT, color: C.ink },
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {children}
    </div>
  </Modal>
);

const Actions = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'flex-end',
    }}
  >
    {children}
  </div>
);

const Help = ({ children }: { children: React.ReactNode }) => (
  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: C.muted }}>
    {children}
  </p>
);

const peopleData = (plan: FazatPlan, without?: number[]) =>
  plan.people
    .filter((p) => !without?.includes(p.id))
    .map((p) => ({ value: String(p.id), label: p.fullName }));

/**
 * The responsible asks (blueprint §4C): «Kërko ndryshim afati» or
 * «Ia kaloj dikujt». The owner decides; until then nothing changes.
 */
export const RequestModal = ({
  plan,
  phase,
  kind,
  onClose,
}: {
  plan: FazatPlan;
  phase: FazaView;
  kind: 'AFAT' | 'PERSON' | null;
  onClose: () => void;
}) => {
  const request = useRequestChange(plan.projectId);
  const [newEnd, setNewEnd] = useState<string | null>(phase.planEnd);
  const [userId, setUserId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (kind) {
      setNewEnd(phase.planEnd);
      setUserId(null);
      setReason('');
    }
  }, [kind, phase.planEnd]);
  const impact =
    kind === 'AFAT' && newEnd && newEnd !== phase.planEnd
      ? impactOf(plan, phase.code, newEnd)
      : [];
  const ok =
    reason.trim().length > 0 &&
    (kind === 'AFAT' ? !!newEnd && newEnd !== phase.planEnd : !!userId);
  return (
    <Shell
      opened={kind !== null}
      onClose={onClose}
      title={kind === 'AFAT' ? 'Kërko ndryshim afati' : 'Ia kaloj dikujt'}
    >
      <Help>
        {kind === 'AFAT'
          ? `Faza ${phase.nr} ${phase.title} ka afatin ${shortDay(phase.planEnd)}. Afatin e ndryshon vetëm pronari: kërkesa shkon te ai bashkë me çka lëviz.`
          : `Faza ${phase.nr} ${phase.title} mbetet e jotja derisa pronari ta miratojë kalimin.`}
      </Help>
      {kind === 'AFAT' ? (
        <DayInput
          label='Afati i ri'
          value={newEnd}
          onChange={setNewEnd}
          minDate={phase.planStart ? new Date(phase.planStart) : undefined}
        />
      ) : (
        <Select
          label='Kujt ia kalon'
          placeholder='Zgjidh…'
          data={peopleData(plan, [plan.me.id])}
          value={userId}
          onChange={setUserId}
          searchable
          size='md'
        />
      )}
      <Textarea
        label='Arsyeja'
        placeholder={
          kind === 'AFAT'
            ? 'P.sh. 3 ditë shi; mbeten 20 tabela me ritmin 1,6 në ditë.'
            : 'P.sh. jam në projektin tjetër deri në janar.'
        }
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        autosize
        minRows={2}
        size='md'
      />
      {kind === 'AFAT' && newEnd && newEnd !== phase.planEnd && (
        <ImpactBox rows={impact} lastDay={planLastDay(plan)} />
      )}
      <Actions>
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!ok}
          loading={request.isPending}
          onClick={() =>
            request.mutate(
              {
                code: phase.code,
                input:
                  kind === 'AFAT'
                    ? { kind: 'AFAT', newEnd, reason: reason.trim() }
                    : {
                        kind: 'PERSON',
                        newUserId: Number(userId),
                        reason: reason.trim(),
                      },
              },
              { onSuccess: onClose },
            )
          }
        >
          Dërgo te pronari
        </Btn>
      </Actions>
    </Shell>
  );
};

/** The owner: «Ndrysho përgjegjësin» (and the helper). */
export const PersonModal = ({
  plan,
  phase,
  opened,
  onClose,
}: {
  plan: FazatPlan;
  phase: FazaView;
  opened: boolean;
  onClose: () => void;
}) => {
  const patch = usePatchFaza(plan.projectId);
  const [who, setWho] = useState<string | null>(null);
  const [helper, setHelper] = useState<string | null>(null);
  useEffect(() => {
    if (opened) {
      setWho(phase.responsible ? String(phase.responsible.id) : null);
      setHelper(phase.helper ? String(phase.helper.id) : null);
    }
  }, [opened, phase.responsible, phase.helper]);
  return (
    <Shell opened={opened} onClose={onClose} title='Ndrysho përgjegjësin'>
      <Help>
        {`${phase.nr} ${phase.title}. Personi i ri merr njoftim me fazën, datat dhe çka i duhet${plan.planSentAt ? '' : ', kur të njoftohet ekipi'}.`}
      </Help>
      <Select
        label='Përgjegjësi'
        placeholder='Zgjidh…'
        data={peopleData(plan)}
        value={who}
        onChange={setWho}
        searchable
        size='md'
      />
      <Select
        label='Ndihmës (nëse ka)'
        placeholder='Pa ndihmës'
        data={peopleData(plan, who ? [Number(who)] : [])}
        value={helper}
        onChange={setHelper}
        searchable
        clearable
        size='md'
      />
      <Actions>
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!who}
          loading={patch.isPending}
          onClick={() =>
            patch.mutate(
              {
                code: phase.code,
                input: {
                  responsibleUserId: Number(who),
                  helperUserId: helper ? Number(helper) : null,
                },
              },
              { onSuccess: onClose },
            )
          }
        >
          Ruaj
        </Btn>
      </Actions>
    </Shell>
  );
};

/** The owner: «Ndrysho afatet», with what else moves before saving. */
export const DatesModal = ({
  plan,
  phase,
  opened,
  onClose,
  presetEnd,
}: {
  plan: FazatPlan;
  phase: FazaView;
  opened: boolean;
  onClose: () => void;
  presetEnd?: string | null;
}) => {
  const patch = usePatchFaza(plan.projectId);
  const [start, setStart] = useState<string | null>(phase.planStart);
  const [end, setEnd] = useState<string | null>(phase.planEnd);
  const [moveLater, setMoveLater] = useState(true);
  useEffect(() => {
    if (opened) {
      setStart(phase.planStart);
      setEnd(presetEnd ?? phase.planEnd);
      setMoveLater(true);
    }
  }, [opened, phase.planStart, phase.planEnd, presetEnd]);
  const later = !!end && !!phase.planEnd && end !== phase.planEnd;
  const impact = later && end ? impactOf(plan, phase.code, end) : [];
  return (
    <Shell opened={opened} onClose={onClose} title='Ndrysho afatet'>
      <Help>{`${phase.nr} ${phase.title}${phase.responsible ? `, e ${firstName(phase.responsible)}` : ''}.`}</Help>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <DayInput label='Fillimi' value={start} onChange={setStart} />
        <DayInput
          label='Afati'
          value={end}
          onChange={setEnd}
          minDate={start ? new Date(start) : undefined}
        />
      </div>
      {later && (
        <>
          <ImpactBox rows={impact} lastDay={planLastDay(plan)} />
          {impact.length > 0 && (
            <Checkbox
              checked={moveLater}
              onChange={(e) => setMoveLater(e.currentTarget.checked)}
              label='Lëviz edhe fazat që presin këtë'
            />
          )}
        </>
      )}
      <Actions>
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!start || !end}
          loading={patch.isPending}
          onClick={() =>
            patch.mutate(
              {
                code: phase.code,
                input: {
                  planStart: start,
                  planEnd: end,
                  moveLater: later && moveLater,
                },
              },
              { onSuccess: onClose },
            )
          }
        >
          Ruaj datat
        </Btn>
      </Actions>
    </Shell>
  );
};

const KINDS = (Object.keys(NEED_KIND_LABEL) as NeedKind[]).map((k) => ({
  value: k,
  label: NEED_KIND_LABEL[k],
}));
const STATES = (Object.keys(NEED_STATE_LABEL) as NeedState[]).map((k) => ({
  value: k,
  label: NEED_STATE_LABEL[k],
}));

/**
 * A need (blueprint §3): Lloji, Çka duhet, Kush e siguron, Deri kur
 * (2 ditë pune para fillimit if left empty), Gjendja.
 */
export const NeedModal = ({
  plan,
  phase,
  need,
  opened,
  onClose,
}: {
  plan: FazatPlan;
  phase: FazaView;
  /** Editing this one; null adds a new one. */
  need: FazaNeedView | null;
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useAddNeed(plan.projectId);
  const patch = usePatchNeed();
  const remove = useDeleteNeed();
  const [kind, setKind] = useState<NeedKind>('MATERIAL');
  const [text, setText] = useState('');
  const [provider, setProvider] = useState<string | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [state, setState] = useState<NeedState>('MUNGON');
  const [expected, setExpected] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const sources = useNeedSources(plan.projectId, opened && !!need);
  const linkData = sources.data
    ? [
        {
          group: 'Transporti',
          items: sources.data.transport.map((x) => ({
            value: `transport:${x.id}`,
            label: x.number,
          })),
        },
        {
          group: 'Doganori',
          items: sources.data.customs.map((x) => ({
            value: `customs:${x.id}`,
            label: x.number,
          })),
        },
        {
          group: 'Dokumentet',
          items: sources.data.files.map((x) => ({
            value: `file:${x.id}`,
            label: x.number,
          })),
        },
      ].filter((g) => g.items.length > 0)
    : [];
  useEffect(() => {
    if (!opened) return;
    setLink(
      need?.source && !need.source.auto
        ? `${need.source.type}:${need.source.id}`
        : null,
    );
    setKind(need?.kind ?? 'MATERIAL');
    setText(need?.text ?? '');
    setProvider(need?.provider ? String(need.provider.id) : null);
    setDue(need?.dueDate ?? null);
    setState(need?.state ?? 'MUNGON');
    setExpected(need?.expectedDate ?? null);
    setSource(need?.sourcePhaseCode ?? null);
  }, [opened, need]);
  const busy = add.isPending || patch.isPending || remove.isPending;
  const save = () => {
    if (need) {
      patch.mutate(
        {
          id: need.id,
          input: {
            text: text.trim(),
            providerUserId: provider ? Number(provider) : null,
            dueDate: due,
            ...(link ? {} : { state, expectedDate: expected }),
            sourceType: link ? (link.split(':')[0] as NeedSourceType) : null,
            sourceId: link ? Number(link.split(':')[1]) : null,
          },
        },
        { onSuccess: onClose },
      );
    } else {
      add.mutate(
        {
          code: phase.code,
          input: {
            kind,
            text: text.trim(),
            providerUserId: provider ? Number(provider) : null,
            dueDate: due,
            sourcePhaseCode: kind === 'FAZE' ? source : null,
          },
        },
        { onSuccess: onClose },
      );
    }
  };
  return (
    <Shell
      opened={opened}
      onClose={onClose}
      title={need ? 'Nevoja' : 'Shto nevojë'}
    >
      <Help>{`Çka duhet që ${phase.nr} ${phase.title} të nisë më ${shortDay(phase.planStart)}.`}</Help>
      {!need && (
        <Select
          label='Lloji'
          data={KINDS}
          value={kind}
          onChange={(v) => v && setKind(v as NeedKind)}
          allowDeselect={false}
          size='md'
        />
      )}
      {kind === 'FAZE' && !need && (
        <Select
          label='Cila fazë duhet të jetë e kryer'
          placeholder='Zgjidh…'
          data={plan.phases
            .filter(
              (p) => p.code !== phase.code && p.status !== 'nuk_aplikohet',
            )
            .map((p) => ({ value: p.code, label: `${p.nr} ${p.title}` }))}
          value={source}
          onChange={(v) => {
            setSource(v);
            const p = plan.phases.find((x) => x.code === v);
            if (p && !text.trim()) setText(`${p.nr} ${p.title}, e kryer`);
          }}
          searchable
          size='md'
        />
      )}
      <TextInput
        label='Çka duhet'
        placeholder='P.sh. Kabllot AC për kanal, 800 m'
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        size='md'
      />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Select
          label='Kush e siguron'
          placeholder='Zgjidh…'
          data={peopleData(plan)}
          value={provider}
          onChange={setProvider}
          searchable
          clearable
          size='md'
        />
        <DayInput
          label='Deri kur'
          placeholder={`${shortDay(need?.due ?? null)} (2 ditë pune para)`}
          value={due}
          onChange={setDue}
          clearable
        />
      </div>
      {need && need.kind !== 'FAZE' && (
        <Select
          label='Lidhe me'
          description='Gjendja vjen vetë nga moduli: Transporti, Doganori ose Dokumentet.'
          placeholder={
            need.source?.auto
              ? `${need.source.number} (vetë, nga kërkesa e fazës)`
              : 'Pa lidhje: gjendjen e shënon ti'
          }
          data={linkData}
          value={link}
          onChange={setLink}
          searchable
          clearable
          size='md'
        />
      )}
      {need && !link && !need.source?.auto && (
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}
        >
          <Select
            label='Gjendja'
            data={STATES}
            value={state}
            onChange={(v) => v && setState(v as NeedState)}
            allowDeselect={false}
            size='md'
          />
          <DayInput
            label='Kur vjen'
            placeholder='Nëse vjen pas datës'
            value={expected}
            onChange={setExpected}
            clearable
          />
        </div>
      )}
      <Actions>
        {need && (
          <Btn
            style={{ marginRight: 'auto', color: TONE.bad.fg }}
            loading={remove.isPending}
            onClick={() => remove.mutate(need.id, { onSuccess: onClose })}
          >
            Hiqe
          </Btn>
        )}
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!text.trim() || (kind === 'FAZE' && !need && !source)}
          loading={busy}
          onClick={save}
        >
          {need ? 'Ruaj' : 'Shto'}
        </Btn>
      </Actions>
    </Shell>
  );
};

/** The provider: «Nuk arrin: jep datë të re». */
export const NewDateModal = ({
  need,
  opened,
  onClose,
}: {
  need: FazaNeedView | null;
  opened: boolean;
  onClose: () => void;
}) => {
  const patch = usePatchNeed();
  const [day, setDay] = useState<string | null>(null);
  useEffect(() => {
    if (opened) setDay(need?.expectedDate ?? null);
  }, [opened, need]);
  if (!need) return null;
  return (
    <Shell opened={opened} onClose={onClose} title='Jep datë të re'>
      <Help>{`${need.text} duhet deri më ${shortDay(need.due)}. Kur vjen? Përgjegjësi i fazës dhe pronari e shohin menjëherë.`}</Help>
      <DayInput label='Vjen më' value={day} onChange={setDay} />
      <Actions>
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!day}
          loading={patch.isPending}
          onClick={() =>
            patch.mutate(
              {
                id: need.id,
                input: { expectedDate: day, state: 'NE_PROCES' },
              },
              { onSuccess: onClose },
            )
          }
        >
          Ruaj datën
        </Btn>
      </Actions>
    </Shell>
  );
};

/** The owner: «+ Shto fazë», a phase of their own in a section. */
export const CustomPhaseModal = ({
  plan,
  section,
  opened,
  onClose,
}: {
  plan: FazatPlan;
  section: 'para' | 'terren';
  opened: boolean;
  onClose: () => void;
}) => {
  const add = useAddCustomFaza(plan.projectId);
  const inSection = plan.phases.filter((p) => p.section === section);
  const [title, setTitle] = useState('');
  const [after, setAfter] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [result, setResult] = useState('');
  useEffect(() => {
    if (!opened) return;
    setTitle('');
    setAfter(inSection[inSection.length - 1]?.code ?? null);
    setPerson(null);
    setStart(null);
    setEnd(null);
    setResult('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);
  const save = () =>
    add.mutate(
      {
        title: title.trim(),
        section,
        afterCode: after,
        responsibleUserId: person ? Number(person) : null,
        planStart: start,
        planEnd: end,
        result: result.trim() || null,
      },
      { onSuccess: onClose },
    );
  return (
    <Shell opened={opened} onClose={onClose} title='Shto fazë'>
      <Help>
        {section === 'para'
          ? 'Një fazë e këtij projekti para terrenit, që shablloni nuk e ka.'
          : 'Një fazë e këtij projekti në terren, që shablloni nuk e ka.'}
      </Help>
      <TextInput
        label='Emri i fazës'
        placeholder='P.sh. Leje nga komuna për rrugën'
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
        size='md'
        data-autofocus
      />
      <Select
        label='Vjen pas'
        data={inSection.map((p) => ({
          value: p.code,
          label: `${p.nr} ${p.title}`,
        }))}
        value={after}
        onChange={setAfter}
        searchable
        size='md'
      />
      <Select
        label='Përgjegjësi'
        placeholder='Zgjidh…'
        data={peopleData(plan)}
        value={person}
        onChange={setPerson}
        searchable
        clearable
        size='md'
      />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <DayInput label='Fillimi' value={start} onChange={setStart} clearable />
        <DayInput
          label='Afati'
          value={end}
          onChange={setEnd}
          minDate={start ?? undefined}
          clearable
        />
      </div>
      <TextInput
        label='Kur quhet e kryer'
        placeholder='P.sh. Leja e nënshkruar, e ngarkuar te Dokumentet'
        value={result}
        onChange={(e) => setResult(e.currentTarget.value)}
        size='md'
      />
      <Actions>
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!title.trim()}
          loading={add.isPending}
          onClick={save}
        >
          Shto fazën
        </Btn>
      </Actions>
    </Shell>
  );
};

/** The owner: «Riemërto» a phase for this project only. */
export const RenameModal = ({
  plan,
  phase,
  opened,
  onClose,
}: {
  plan: FazatPlan;
  phase: FazaView;
  opened: boolean;
  onClose: () => void;
}) => {
  const patch = usePatchFaza(plan.projectId);
  const [title, setTitle] = useState('');
  useEffect(() => {
    if (opened) setTitle(phase.title);
  }, [opened, phase.title]);
  return (
    <Shell opened={opened} onClose={onClose} title='Riemërto fazën'>
      <Help>
        {phase.custom
          ? 'Emri vlen vetëm për këtë projekt.'
          : `Emri vlen vetëm për këtë projekt. Në shabllon mbetet «${phase.templateTitle}».`}
      </Help>
      <TextInput
        label='Emri'
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
        size='md'
        data-autofocus
      />
      <Actions>
        {!phase.custom && phase.title !== phase.templateTitle && (
          <Btn
            style={{ marginRight: 'auto' }}
            loading={patch.isPending}
            onClick={() =>
              patch.mutate(
                { code: phase.code, input: { title: null } },
                { onSuccess: onClose },
              )
            }
          >
            Kthe emrin e shabllonit
          </Btn>
        )}
        <Btn onClick={onClose}>Anulo</Btn>
        <Btn
          kind='pri'
          disabled={!title.trim() || title.trim() === phase.title}
          loading={patch.isPending}
          onClick={() =>
            patch.mutate(
              { code: phase.code, input: { title: title.trim() } },
              { onSuccess: onClose },
            )
          }
        >
          Ruaj
        </Btn>
      </Actions>
    </Shell>
  );
};
