import { useState } from 'react';
import type {
  AbsenceInput,
  AbsenceKind,
  LeavePayload,
  LejeReason,
  ProfilePerson,
} from '../../api/employeeProfile';
import { useAddAbsence, useLeavePreview } from '../../queries';
import { checkLines, overlapLine } from '../../shared/checkLines';
import type { AbsencePerson } from '.';

/**
 * Shto mungesë / Kërko pushim: the form's state, the server's preview
 * (days, overlaps, the three checks) and the save. The modal only draws.
 */
export const useAbsenceForm = ({
  person,
  asOwner,
  initialFrom,
  leave,
  people,
  opened,
  onClose,
}: {
  person: AbsencePerson;
  asOwner: boolean;
  initialFrom: string;
  leave: LeavePayload | undefined;
  people: ProfilePerson[];
  opened: boolean;
  onClose: () => void;
}) => {
  const [kind, setKind] = useState<AbsenceKind>('VJETOR');
  const [reason, setReason] = useState<LejeReason>('MARTESE');
  const [fromOn, setFromOn] = useState<string | null>(initialFrom);
  const [toOn, setToOn] = useState<string | null>(initialFrom);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [paper, setPaper] = useState<File | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const input: AbsenceInput | null =
    fromOn && toOn && toOn >= fromOn
      ? {
          kind,
          lejeReason: kind === 'LEJE' ? reason : null,
          fromOn,
          toOn,
          excludedDates: excluded,
        }
      : null;
  const preview = useLeavePreview(person.id, input, opened);
  const p = preview.data;
  const sick = kind === 'MJEKESOR';
  const approvedAtOnce = asOwner || sick;
  const save = useAddAbsence(
    person.id,
    approvedAtOnce
      ? 'Mungesa u ruajt.'
      : 'Kërkesa u dërgua. Pronarët u njoftuan.',
  );

  // Ticked chips: the candidates minus the unticked ones.
  const candidates = p?.candidates ?? [];
  const taken = candidates.filter((d) => !excluded.includes(d));
  const lines = p
    ? [
        ...(overlapLine(p) ? [overlapLine(p)!] : []),
        ...checkLines(kind, p.checks, {
          sickUsed: leave?.balance.sick.used,
          sickOf: leave?.balance.sick.of,
        }),
      ]
    : [];
  const left = leave?.balance.annual.left;
  const coverOptions = [
    { value: '', label: 'Askush' },
    ...people
      .filter((x) => x.id !== person.id && x.status === 'AKTIV')
      .map((x) => ({ value: String(x.id), label: x.fullName })),
  ];
  const badRange = Boolean(fromOn && toOn && toOn < fromOn);

  const send = () =>
    input &&
    save.mutate(
      {
        input: {
          ...input,
          excludedDates: excluded.filter((d) => candidates.includes(d)),
          coveredById: cover ? Number(cover) : null,
          note: note.trim() || undefined,
        },
        file: sick ? paper : null,
      },
      { onSuccess: onClose },
    );

  return {
    kind,
    setKind,
    reason,
    setReason,
    fromOn,
    setFromOn,
    toOn,
    setToOn,
    excluded,
    setExcluded,
    paper,
    setPaper,
    cover,
    setCover,
    note,
    setNote,
    input,
    preview,
    p,
    sick,
    approvedAtOnce,
    save,
    candidates,
    taken,
    lines,
    left,
    coverOptions,
    badRange,
    send,
  };
};
