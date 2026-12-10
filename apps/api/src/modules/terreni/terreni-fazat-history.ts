import type { PrismaClient } from '@prisma/client';
import { firstName, shortDay } from './terreni-fazat.service';

/** One line of a project's Historiku. */
export interface FazatHistoryEntry {
  date: Date;
  text: string;
  person: { id: number; fullName: string } | null;
}

type Json = Record<string, unknown> | null;

const obj = (v: unknown): Json =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (typeof v === 'number' ? v : null);
const has = (o: Json, k: string) => !!o && k in o;

const NEED_STATE: Record<string, string> = {
  MUNGON: 'mungon',
  NE_PROCES: 'në proces',
  GATI: 'gati',
};

/**
 * The Fazat lines of a project's Historiku: every assignment, «E pashë»,
 * request and decision, from TerreniAudit (the morning jobs left out).
 */
export async function fazatHistory(
  prisma: PrismaClient,
  projectId: number,
): Promise<FazatHistoryEntry[]> {
  const rows = await prisma.terreniAudit.findMany({
    where: {
      projectId,
      action: { startsWith: 'faza.' },
      NOT: { action: 'faza.job' },
    },
    orderBy: { at: 'desc' },
    take: 500,
  });
  if (!rows.length) return [];

  const [phases, needs, requests] = await Promise.all([
    prisma.terreniPhase.findMany({
      where: { projectId },
      select: {
        id: true,
        code: true,
        titleOverride: true,
        templatePhase: { select: { nr: true, shortTitle: true } },
      },
    }),
    prisma.terreniPhaseNeed.findMany({
      where: { projectPhase: { projectId } },
      select: {
        id: true,
        text: true,
        projectPhase: { select: { code: true } },
      },
    }),
    prisma.terreniPhaseChangeRequest.findMany({
      where: { projectPhase: { projectId } },
      select: {
        id: true,
        kind: true,
        projectPhase: { select: { code: true } },
      },
    }),
  ]);
  const byId = new Map(phases.map((p) => [String(p.id), p]));
  const byCode = new Map(phases.map((p) => [p.code, p]));
  const needById = new Map(needs.map((n) => [String(n.id), n]));
  const reqById = new Map(requests.map((r) => [String(r.id), r]));

  const ids = new Set<number>();
  for (const r of rows) {
    if (r.actorId) ids.add(r.actorId);
    const a = obj(r.after);
    for (const k of [
      'responsibleUserId',
      'helperUserId',
      'newUserId',
      'providerUserId',
    ]) {
      const v = num(a?.[k]);
      if (v) ids.add(v);
    }
  }
  const users = await prisma.user.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, fullName: true },
  });
  const user = new Map(users.map((u) => [u.id, u]));
  const who = (v: unknown) => {
    const id = num(v);
    return id ? firstName(user.get(id) ?? null) || '—' : null;
  };

  const label = (code: string | null | undefined) => {
    const p = code ? byCode.get(code) : undefined;
    if (!p) return code ? `faza ${code}` : 'faza';
    return `${p.templatePhase.nr} ${p.titleOverride ?? p.templatePhase.shortTitle}`;
  };
  const phaseOfRow = (rowId: string) => byId.get(rowId)?.code ?? null;

  const out: FazatHistoryEntry[] = [];
  for (const r of rows) {
    const b = obj(r.before);
    const a = obj(r.after);
    let text: string | null = null;
    switch (r.action) {
      case 'faza.plan.start':
        text = 'Plani i fazave u mbush nga shablloni';
        break;
      case 'faza.plan.quick':
        text = 'Fazat u caktuan shpejt sipas llojit të punës';
        break;
      case 'faza.plan.sent': {
        const n = Array.isArray(a?.people) ? a.people.length : 0;
        text = `Plani i fazave iu dërgua ekipit${n ? ` (${n} persona)` : ''}`;
        break;
      }
      case 'faza.dates.confirmed':
        text = 'Datat e fazave u konfirmuan';
        break;
      case 'faza.order':
        text = 'Radha e fazave u ndryshua';
        break;
      case 'faza.plan': {
        const parts: string[] = [];
        if (has(a, 'responsibleUserId'))
          parts.push(
            a?.responsibleUserId
              ? `përgjegjës ${who(a.responsibleUserId)}`
              : 'pa përgjegjës',
          );
        if (has(a, 'helperUserId'))
          parts.push(
            a?.helperUserId ? `ndihmës ${who(a.helperUserId)}` : 'pa ndihmës',
          );
        if (has(a, 'planStart') || has(a, 'planEnd'))
          parts.push(
            `datat ${shortDay(str(a?.planStart) ?? str(b?.planStart))} → ${shortDay(str(a?.planEnd) ?? str(b?.planEnd))}`,
          );
        if (has(a, 'title'))
          parts.push(
            str(a?.title)
              ? `u riemërtua «${str(a?.title)}»`
              : 'mori emrin e shabllonit',
          );
        if (has(a, 'applicable'))
          parts.push(a?.applicable ? 'u aktivizua' : 'nuk aplikohet');
        const moved = Array.isArray(a?.moved) ? a.moved.length : 0;
        if (moved) parts.push(`lëvizën edhe ${moved} faza`);
        if (!parts.length) continue;
        text = `Faza ${label(phaseOfRow(r.rowId))}: ${parts.join(', ')}`;
        break;
      }
      case 'faza.seen':
        text = r.rowId.endsWith(':all')
          ? '«E pashë» për fazat e tij në këtë projekt'
          : `«E pashë»: faza ${label(phaseOfRow(r.rowId))}`;
        break;
      case 'faza.request.opened': {
        const phase = label(str(a?.phase));
        const reason = str(a?.reason);
        text =
          a?.kind === 'PERSON'
            ? `Kërkesë: faza ${phase} t'i kalojë ${who(a?.newUserId) ?? 'dikujt'}`
            : `Kërkesë: afati i fazës ${phase} më ${shortDay(str(a?.newEnd))}`;
        if (reason) text += ` (${reason})`;
        break;
      }
      case 'faza.request.approved':
      case 'faza.request.refused': {
        const req = reqById.get(r.rowId);
        const ok = r.action === 'faza.request.approved';
        const comment = str(a?.comment);
        const moved = Array.isArray(a?.moved) ? a.moved.length : 0;
        text = `Kërkesa për fazën ${label(req?.projectPhase.code)} ${ok ? 'u pranua' : 'u refuzua'}${ok && moved ? `; lëvizën edhe ${moved} faza` : ''}${comment ? ` (${comment})` : ''}`;
        break;
      }
      case 'faza.request.withdrawn':
        text = 'Një kërkesë për ndryshim faze u tërhoq';
        break;
      case 'faza.need.added':
        text = `Nevojë e re për fazën ${label(str(a?.phase))}: ${str(a?.text) ?? ''}`;
        break;
      case 'faza.need.updated': {
        const n = needById.get(r.rowId);
        const parts: string[] = [];
        const st = str(a?.state);
        if (st) parts.push(NEED_STATE[st] ?? st.toLowerCase());
        if (str(a?.expectedDate))
          parts.push(`vjen më ${shortDay(str(a?.expectedDate))}`);
        if (has(a, 'providerUserId'))
          parts.push(
            a?.providerUserId
              ? `e siguron ${who(a.providerUserId)}`
              : 'pa emër',
          );
        if (has(a, 'sourceType'))
          parts.push(
            a?.sourceType ? 'u lidh me modulin' : 'pa lidhje me modul',
          );
        if (str(a?.dueDate)) parts.push(`deri më ${shortDay(str(a?.dueDate))}`);
        if (!parts.length) continue;
        text = `Nevoja «${n?.text ?? str(b?.text) ?? '…'}»${n ? ` (faza ${label(n.projectPhase.code)})` : ''}: ${parts.join(', ')}`;
        break;
      }
      case 'faza.need.deleted':
        text = `Nevoja «${str(b?.text) ?? '…'}» u hoq nga faza ${label(str(b?.phase))}`;
        break;
      case 'faza.custom.added':
        text =
          `Fazë e re në plan: ${str(a?.nr) ?? ''} ${str(a?.title) ?? ''}`.trim();
        break;
      case 'faza.custom.deleted':
        text = `Faza ${str(b?.nr) ?? ''} ${str(b?.title) ?? str(b?.code) ?? ''} u hoq nga plani`;
        break;
      case 'faza.closed':
        text = `Faza ${label(phaseOfRow(r.rowId))} u mbyll`;
        break;
      default:
        continue;
    }
    out.push({
      date: r.at,
      text,
      person: r.actorId ? (user.get(r.actorId) ?? null) : null,
    });
  }
  return out;
}
