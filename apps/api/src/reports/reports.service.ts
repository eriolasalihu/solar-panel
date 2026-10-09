import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DealOutcome } from '@prisma/client';
import {
  differenceInCalendarDays,
  endOfISOWeek,
  format,
  getISOWeek,
  startOfDay,
  startOfISOWeek,
} from 'date-fns';
import { sq } from 'date-fns/locale';
import PDFDocument from 'pdfkit';
import { CompanyService } from '../company/company.service';
import {
  BLOCK_LABELS,
  PHASE_BY_KEY,
  PhaseBlock,
  phaseName,
} from '../common/phases';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

/** A deal with no phase move for this long counts as stuck. */
export const IDLE_DAYS = 21;

const eur = (n: number) =>
  `€${n.toLocaleString('en', { maximumFractionDigits: 0 })}`;
const kw = (n: number) =>
  `${n.toLocaleString('en', { maximumFractionDigits: 2 })} kW`;
/** Albanian dates; month names are lowercase in Albanian ("6 tetor 2026"). */
export const sqDate = (d: Date, pattern: string) =>
  format(d, pattern, { locale: sq }).toLowerCase();
/** "1 projekt" / "3 projekte": Albanian plurals are irregular, so both forms are given. */
export const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
/** "Java 41, 6–12 tetor 2026"; "Java 40, 29 shtator – 5 tetor 2026" across months. */
export const weekLabel = (start: Date, end: Date) =>
  `Java ${getISOWeek(start)}, ${start.getMonth() === end.getMonth() ? `${sqDate(start, 'd')}–` : `${sqDate(start, start.getFullYear() === end.getFullYear() ? 'd MMMM' : 'd MMMM yyyy')} – `}${sqDate(end, 'd MMMM yyyy')}`;

type WeeklyReport = Awaited<ReturnType<ReportsService['weekly']>>;

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private company: CompanyService,
    private mail: MailService,
    private config: ConfigService,
  ) {}

  /**
   * The weekly report, built only from what's in the database: deals,
   * phase moves, tasks, meetings and the waiting-on list.
   */
  async weekly(date?: string) {
    const ref = date ? new Date(date) : new Date();
    if (Number.isNaN(ref.getTime())) {
      throw new BadRequestException(
        'date duhet të jetë një datë si 2026-10-06',
      );
    }
    const start = startOfISOWeek(ref);
    const end = endOfISOWeek(ref);
    const now = new Date();
    const inWeek = { gte: start, lte: end };

    const [
      openDeals,
      moves,
      created,
      closed,
      dependencies,
      openTasks,
      meetings,
      structure,
    ] = await Promise.all([
      this.prisma.project.findMany({
        where: { outcome: DealOutcome.OPEN },
        include: {
          partner: { select: { name: true } },
          manager: { select: { fullName: true } },
          phaseChanges: { orderBy: { changedAt: 'desc' }, take: 1 },
        },
      }),
      this.prisma.phaseChange.findMany({
        where: { changedAt: inWeek, fromPhase: { not: null } },
        orderBy: { changedAt: 'asc' },
        include: { project: { select: { id: true, title: true } } },
      }),
      this.prisma.project.findMany({
        where: { createdAt: inWeek },
        orderBy: { createdAt: 'asc' },
        // The phase it started in (not the one it is in now).
        include: { phaseChanges: { orderBy: { changedAt: 'asc' }, take: 1 } },
      }),
      this.prisma.project.findMany({
        where: { closedAt: inWeek },
        orderBy: { closedAt: 'asc' },
      }),
      this.prisma.dependency.findMany({
        where: { resolvedAt: null },
        orderBy: { since: 'asc' },
        include: {
          project: { select: { id: true, title: true, phase: true } },
          owner: { select: { fullName: true } },
        },
      }),
      this.prisma.task.findMany({
        where: { doneAt: null },
        include: { assignee: { select: { fullName: true } } },
      }),
      this.prisma.meeting.count({ where: { heldAt: inWeek } }),
      this.company.structure(),
    ]);

    const company = this.config.get<string>('COMPANY_NAME') ?? 'ACSOLAR';
    const value = (d: { valueEur: { toNumber(): number } | null }) =>
      d.valueEur?.toNumber() ?? 0;
    const size = (d: { capacityKw: { toNumber(): number } | null }) =>
      d.capacityKw?.toNumber() ?? 0;
    const pipelineValue = openDeals.reduce((sum, d) => sum + value(d), 0);

    // What moved
    const moved = [
      ...created.map((d) => ({
        projectId: d.id,
        text: `${d.title} nisi në fazën ${phaseName(d.phaseChanges[0]?.toPhase ?? d.phase)}.`,
      })),
      ...moves.map((m) => ({
        projectId: m.project.id,
        text: `${m.project.title} kaloi nga ${phaseName(m.fromPhase!)} në ${phaseName(m.toPhase)}.`,
      })),
      ...closed.map((d) => ({
        projectId: d.id,
        text: `${d.title}: ${d.outcome === DealOutcome.WON ? 'u fitua' : 'u humb'}.`,
      })),
    ];

    // What is stuck
    const idle = openDeals
      .map((d) => ({
        deal: d,
        days: differenceInCalendarDays(
          now,
          d.phaseChanges[0]?.changedAt ?? d.createdAt,
        ),
      }))
      .filter((x) => x.days >= IDLE_DAYS)
      .sort((a, b) => b.days - a.days);
    const stuck = [
      ...dependencies.map((dep) => {
        const days = differenceInCalendarDays(now, dep.since);
        const what = dep.detail ? ` për ${dep.detail}` : '';
        return {
          projectId: dep.project?.id ?? null,
          title: dep.project
            ? `${dep.project.title} — në pritje: ${dep.waitingFor}`
            : `Në pritje: ${dep.waitingFor}`,
          detail: `Në pritje: ${dep.waitingFor} (${dep.type === 'EXTERNAL' ? 'i jashtëm' : 'i brendshëm'})${what}, prej ${count(days, 'dite', 'ditësh')}${dep.lastFollowUpAt ? `, rikujtimi i fundit më ${sqDate(dep.lastFollowUpAt, 'd MMMM')}` : ', ende pa rikujtim'}.`,
          days,
        };
      }),
      ...idle.map(({ deal, days }) => ({
        projectId: deal.id,
        title: `${deal.title} — pa lëvizje`,
        detail: `${count(days, 'ditë', 'ditë')} në fazën ${phaseName(deal.phase)}.`,
        days,
      })),
    ];

    // Risks ahead
    // A task due today is not overdue yet; due dates are stored as midnight.
    const today = startOfDay(now);
    const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today);
    const noValue = openDeals.filter((d) => d.valueEur === null);
    const noOwner = openDeals.filter((d) => d.managerId === null);
    const notChased = dependencies.filter(
      (d) => differenceInCalendarDays(now, d.lastFollowUpAt ?? d.since) >= 7,
    );
    const risks = [
      overdue.length &&
        `${overdue.length === 1 ? '1 detyrë është' : `${overdue.length} detyra janë`} me vonesë${overdue[0].assignee ? `, p.sh. "${overdue[0].title}" (${overdue[0].assignee.fullName})` : ''}.`,
      notChased.length &&
        `${notChased.length} ${notChased.length === 1 ? 'pritje nuk është rikujtuar' : 'pritje nuk janë rikujtuar'} prej një jave ose më shumë.`,
      noValue.length &&
        `${noValue.length} nga ${count(openDeals.length, 'projekt aktiv', 'projekte aktive')} ${noValue.length === 1 ? 'nuk ka' : 'nuk kanë'} vlerë, ndaj vlera totale e projekteve është më e ulët se në të vërtetë.`,
      noOwner.length &&
        `${noOwner.length === 1 ? '1 projekt aktiv nuk ka' : `${noOwner.length} projekte aktive nuk kanë`} përgjegjës.`,
      ...structure.people
        .filter((p) => p.overloaded)
        .map(
          (p) => `${p.fullName} ka ngarkesë të tepërt (${p.overloadReason}).`,
        ),
      openTasks.length === 0 &&
        openDeals.length > 0 &&
        'Nuk ka detyra të hapura të regjistruara, ndaj projektet aktive nuk kanë plan të shkruar për hapat e ardhshëm.',
    ].filter((r): r is string => Boolean(r));

    // Pipeline by block
    const blocks: PhaseBlock[] = ['SUPPLY', 'CLIENT', 'DELIVERY'];
    const pipelineByBlock = blocks.map((block) => {
      const deals = openDeals.filter(
        (d) => PHASE_BY_KEY[d.phase].block === block,
      );
      return {
        block,
        label: BLOCK_LABELS[block],
        deals: deals.length,
        valueEur: deals.reduce((sum, d) => sum + value(d), 0),
        capacityKw: deals.reduce((sum, d) => sum + size(d), 0),
      };
    });

    // Two-sentence summary + the single most valuable action.
    const largest = [...openDeals].sort(
      (a, b) => value(b) - value(a) || size(b) - size(a),
    )[0];
    const firstSentence = openDeals.length
      ? `${company} ka ${count(openDeals.length, 'projekt aktiv', 'projekte aktive')}${pipelineValue ? ` me vlerë ${eur(pipelineValue)}` : ''}, ku më i madhi është ${largest.title}${size(largest) ? ` me ${kw(size(largest))}` : ''} në fazën ${phaseName(largest.phase)}; ${moved.length ? `${count(moved.length, 'ndryshim', 'ndryshime')} këtë javë` : 'asgjë nuk lëvizi këtë javë'}.`
      : `${company} nuk ka projekte aktive këtë javë.`;
    const topWait = dependencies[0];
    const action = topWait
      ? `Dërgo rikujtim te: ${topWait.waitingFor}${topWait.detail ? ` (${topWait.detail})` : ''}${topWait.project ? `, që ${topWait.project.title} të ecë përpara` : ''}.`
      : overdue[0]
        ? `Përfundo detyrën me vonesë "${overdue[0].title}".`
        : idle[0]
          ? `Zhblloko ${idle[0].deal.title}: ${count(idle[0].days, 'ditë', 'ditë')} pa lëvizje në fazën ${phaseName(idle[0].deal.phase)}.`
          : noValue.length
            ? 'Shto vlerën te projektet aktive, që vlera totale të mund të matet.'
            : 'Vazhdo t’i çosh projektet aktive në fazën e radhës.';

    return {
      company,
      week: {
        number: getISOWeek(start),
        start,
        end,
        label: weekLabel(start, end),
      },
      generatedAt: now,
      summary: firstSentence,
      action,
      moved,
      stuck,
      risks,
      pipelineByBlock,
      glance: {
        activeDeals: openDeals.length,
        valueInPipeline: pipelineValue,
        openTasks: openTasks.length,
        overdueTasks: overdue.length,
        meetingsThisWeek: meetings,
        waitingItems: dependencies.length,
        wonThisWeek: closed.filter((d) => d.outcome === DealOutcome.WON).length,
      },
    };
  }

  /** The same report as a PDF (A4, standard fonts). */
  async pdf(
    date?: string,
  ): Promise<{ buffer: Buffer; filename: string; report: WeeklyReport }> {
    const report = await this.weekly(date);
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: { Title: `Raporti javor – ${report.week.label}` },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const amber = '#B45309';
    const muted = '#6B7280';
    const heading = (text: string) => {
      doc
        .moveDown(1)
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor('#111827')
        .text(text);
      doc.moveDown(0.3).font('Helvetica').fontSize(10.5).fillColor('#111827');
    };
    const bullets = (items: string[], empty: string) => {
      if (!items.length) {
        doc.fillColor(muted).text(empty).fillColor('#111827');
        return;
      }
      items.forEach((item) => doc.text(`•  ${item}`, { paragraphGap: 4 }));
    };

    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor('#111827')
      .text('Raporti javor');
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor(muted)
      .text(
        `${report.company} · ${report.week.label} · përgatitur më ${sqDate(report.generatedAt, 'd MMMM yyyy, HH:mm')}`,
      );

    doc
      .moveDown(1)
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#111827')
      .text('Në dy fjali');
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .text(report.summary, { paragraphGap: 3 });
    doc
      .fillColor(amber)
      .text(`Veprimi më i vlefshëm: ${report.action}`)
      .fillColor('#111827');

    heading('Çfarë lëvizi');
    bullets(
      report.moved.map((m) => m.text),
      'Asgjë nuk lëvizi këtë javë.',
    );

    heading('Çfarë ka ngecur');
    bullets(
      report.stuck.map((s) => `${s.title}: ${s.detail}`),
      'Asgjë nuk ka ngecur.',
    );

    heading('Rreziqet përpara');
    bullets(report.risks, 'Nuk u gjet asnjë rrezik.');

    heading('Projektet sipas blloqeve');
    report.pipelineByBlock.forEach((b) =>
      doc.text(
        `${b.label}: ${eur(b.valueEur)} · ${count(b.deals, 'projekt', 'projekte')} · ${kw(b.capacityKw)}`,
      ),
    );

    heading('Java në një vështrim');
    const g = report.glance;
    [
      `Vlera e projekteve aktive: ${eur(g.valueInPipeline)}`,
      `Projekte aktive: ${g.activeDeals} (të fituara këtë javë: ${g.wonThisWeek})`,
      `Detyra të hapura: ${g.openTasks} (me vonesë: ${g.overdueTasks})`,
      `Takime këtë javë: ${g.meetingsThisWeek}`,
      `Në pritje: ${g.waitingItems}`,
    ].forEach((line) => doc.text(line));

    doc.end();
    return {
      buffer: await done,
      filename: `weekly-report-${format(report.week.start, 'RRRR')}-w${String(report.week.number).padStart(2, '0')}.pdf`,
      report,
    };
  }

  /** Emails the PDF (plus a short text version) to the chosen people. */
  async send(date: string | undefined, employeeIds: number[]) {
    const people = await this.prisma.employee.findMany({
      where: { id: { in: employeeIds } },
      select: { id: true, fullName: true, email: true },
    });
    const withEmail = people.filter(
      (p): p is typeof p & { email: string } => !!p.email,
    );
    if (!withEmail.length) {
      throw new BadRequestException(
        'Asnjë nga personat e zgjedhur nuk ka adresë email-i. Shtoni një te Struktura e kompanisë.',
      );
    }
    const { buffer, filename, report } = await this.pdf(date);
    const text = [
      `Raporti javor – ${report.week.label}`,
      '',
      report.summary,
      `Veprimi më i vlefshëm: ${report.action}`,
      '',
      'Raporti i plotë është bashkëngjitur si PDF.',
    ].join('\n');

    await this.mail.send({
      // Objects, not "Name <email>" strings: nodemailer then quotes names safely.
      to: withEmail.map((p) => ({ name: p.fullName, address: p.email })),
      subject: `Raporti javor – ${report.company} – java ${report.week.number}`,
      text,
      html: text
        .split('\n')
        .map((line) => (line ? `<p>${escapeHtml(line)}</p>` : ''))
        .join(''),
      attachments: [
        { filename, content: buffer, contentType: 'application/pdf' },
      ],
    });

    return {
      sentTo: withEmail.map((p) => p.fullName),
      skipped: people.filter((p) => !p.email).map((p) => p.fullName),
    };
  }

  mailStatus() {
    return {
      configured: this.mail.isConfigured(),
      missing: this.mail.missingSettings(),
    };
  }
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
