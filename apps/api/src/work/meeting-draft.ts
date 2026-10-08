import { addDays, format, isValid, parse } from 'date-fns';

// Turns free-typed meeting notes (Albanian or English) into a suggested
// record using simple, predictable rules — no AI. The person reviews and
// fixes the draft before anything is saved, and the same draft shape can
// later be produced by an AI model instead.

interface DraftPerson {
  id: number;
  fullName: string;
}

interface DraftDeal {
  id: number;
  title: string;
  partnerName: string;
}

export interface MeetingDraft {
  title: string;
  heldAt: string; // yyyy-MM-dd
  summary: string;
  decisions: string[];
  tasks: { title: string; assigneeId: number | null; dueDate: string | null }[];
  attendeeIds: number[];
  projectId: number | null;
  /** How the draft was made, so the UI can say so. */
  source: 'rules';
}

const BULLET = /^\s*(?:[-*•–]|\d+[.)]|\[[ xX]?\])\s+/;
const ACTION =
  /^(?:todo|to do|action|detyr[eë]|duhet|do t[eë]|->|=>)\s*[:-]?\s*/i;
const DECISION =
  /^(?:decision|decided|agreed|vendim|u vendos|ra dakord|u pajtuam)\s*[:-]?\s*/i;

// Calendar dates only ("2026-10-05"), so no timezone can shift them a day.
const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Finds a due date in a line: 15.10, 15.10.2026, 2026-10-15, tomorrow/nesër. */
function findDueDate(line: string, today: Date): string | null {
  if (/\b(tomorrow|nes[eë]r)\b/i.test(line)) return iso(addDays(today, 1));
  if (/\b(next week|jav[eë]n tjet[eë]r)\b/i.test(line))
    return iso(addDays(today, 7));
  const isoMatch = line.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const d = parse(isoMatch[1], 'yyyy-MM-dd', today);
    if (isValid(d)) return iso(d);
  }
  const dotted = line.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/);
  if (dotted) {
    const [, dd, mm, yy] = dotted;
    const year = yy
      ? yy.length === 2
        ? `20${yy}`
        : yy
      : String(today.getFullYear());
    const d = parse(`${dd}.${mm}.${year}`, 'd.M.yyyy', today);
    if (isValid(d)) return iso(d);
  }
  return null;
}

const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0];

/** People mentioned as "@Dren", "Dren:" or by name anywhere. */
function mentionedPeople(text: string, people: DraftPerson[]) {
  return people.filter((p) =>
    new RegExp(
      `(^|[^\\p{L}])@?${escapeRegExp(firstName(p.fullName))}(?![\\p{L}])`,
      'iu',
    ).test(text),
  );
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function draftMeeting(
  notes: string,
  people: DraftPerson[],
  deals: DraftDeal[],
  today = new Date(),
): MeetingDraft {
  const lines = notes
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && l !== '...' && l !== '…');

  const titleLine = lines.find((l) => !BULLET.test(l)) ?? lines[0] ?? '';
  const title =
    titleLine
      .replace(BULLET, '')
      .replace(/[.:]+$/, '')
      .slice(0, 120) || 'Shënime takimi';

  const decisions: string[] = [];
  const tasks: MeetingDraft['tasks'] = [];
  const points: string[] = [];

  for (const raw of lines) {
    if (raw === titleLine) continue;
    const isCheckbox = /^\s*\[[ ]?\]/.test(raw);
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;

    if (DECISION.test(line)) {
      decisions.push(capitalize(line.replace(DECISION, '')));
      continue;
    }
    const mentioned = mentionedPeople(line, people);
    // "@Dren …" or "Dren: …" makes a line a task for Dren; in a line that is
    // already a task ("TODO: Vesa prepares…"), the first person named gets it.
    const addressed = mentioned.find((p) =>
      new RegExp(
        `(^|\\s)@${escapeRegExp(firstName(p.fullName))}|^${escapeRegExp(firstName(p.fullName))}\\s*:`,
        'iu',
      ).test(line),
    );
    const isAction = isCheckbox || ACTION.test(line);
    const person = addressed ?? (isAction ? mentioned[0] : undefined);
    if (isAction || addressed) {
      const cleaned = line
        .replace(ACTION, '')
        .replace(/^@?\p{L}+\s*:\s*/u, (m) =>
          person &&
          m.toLowerCase().includes(firstName(person.fullName).toLowerCase())
            ? ''
            : m,
        )
        .replace(/@(\p{L}+)/gu, '$1')
        .trim();
      tasks.push({
        title: capitalize(cleaned).slice(0, 300),
        assigneeId: person?.id ?? null,
        dueDate: findDueDate(line, today),
      });
      continue;
    }
    points.push(line);
  }

  const lowered = notes.toLowerCase();
  const deal =
    deals.find((d) => lowered.includes(d.title.toLowerCase())) ??
    deals.find(
      (d) => d.partnerName && lowered.includes(d.partnerName.toLowerCase()),
    ) ??
    null;

  return {
    title: capitalize(title),
    heldAt: iso(today),
    summary: points.map((p) => (/[.!?]$/.test(p) ? p : `${p}.`)).join(' '),
    decisions,
    tasks,
    attendeeIds: mentionedPeople(notes, people).map((p) => p.id),
    projectId: deal?.id ?? null,
    source: 'rules',
  };
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
