import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isLogistics, roleUserSelect } from '../../common/company-roles';
import { PrismaService } from '../../database/prisma.service';

/** What the header search looks in, in the order the groups are shown. */
export const SEARCH_MODULES = [
  'PROJECT',
  'REPORT',
  'PRODUCT',
  'MEETING',
  'PERSON',
  'NOTE',
] as const;
export type SearchModule = (typeof SEARCH_MODULES)[number];

/** What the stock manager searches: products only, like his menu. */
const LOGISTICS_MODULES: readonly SearchModule[] = ['PRODUCT'];

/**
 * One hit. The words (stage, phase, department, status) stay keys: the web
 * app names them, as on every other screen.
 */
export type SearchResult = {
  /** A number, except Terreni reports (their id is the phone's UUID). */
  id: number | string;
  module: SearchModule;
  title: string;
  /** The second line: the client, the place, the project, the SKU… */
  subtitle: string | null;
  /** A key the web app turns into words (stage, phase, department…). */
  tag: string | null;
  /** The report's or note's project, for its link. */
  projectId: number | null;
  timestamp: string;
};

export type SearchGroup = {
  module: SearchModule;
  total: number;
  results: SearchResult[];
};

/** The header search: the modules that have hits. */
export type SearchPreview = { query: string; groups: SearchGroup[] };

/** One module's hits, a page at a time. */
export type SearchPage = SearchGroup & { query: string };

const MAX_QUERY = 100;
const MAX_TOKENS = 5;

/** "  shtëpi   Gjilan " -> ["shtëpi", "Gjilan"]; every word must match. */
const tokensOf = (q: string) =>
  q
    .trim()
    .slice(0, MAX_QUERY)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_TOKENS);

const like = (token: string) => ({
  contains: token,
  mode: Prisma.QueryMode.insensitive,
});

/**
 * Each word has to be found in one of the fields: "Gjilan shtëpi" finds
 * "Shtëpi private, Gjilan". `fields(token)` lists the OR for one word.
 */
const everyWord = <W>(tokens: string[], fields: (token: string) => W[]) => ({
  AND: tokens.map((t) => ({ OR: fields(t) })),
});

type Finder = {
  count: (tokens: string[], userId: number) => Promise<number>;
  find: (
    tokens: string[],
    userId: number,
    skip: number,
    take: number,
  ) => Promise<SearchResult[]>;
};

/**
 * The global search ("Kërko"): one query across projects, field reports,
 * products, meetings, people and the user's own notes. Leads, partners,
 * suppliers and finance are left out while those screens are held back.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly finders: Record<SearchModule, Finder> = {
    PROJECT: (() => {
      const where = (tokens: string[]): Prisma.ProjectWhereInput =>
        everyWord<Prisma.ProjectWhereInput>(tokens, (t) => [
          { title: like(t) },
          { code: like(t) },
          { location: like(t) },
          { siteDescription: like(t) },
          { contactName: like(t) },
          { partner: { name: like(t) } },
        ]);
      return {
        count: (tokens) => this.prisma.project.count({ where: where(tokens) }),
        find: async (tokens, _userId, skip, take) => {
          const rows = await this.prisma.project.findMany({
            where: where(tokens),
            orderBy: { updatedAt: 'desc' },
            skip,
            take,
            select: {
              id: true,
              title: true,
              code: true,
              location: true,
              stage: true,
              updatedAt: true,
              partner: { select: { name: true } },
            },
          });
          return rows.map((r) => ({
            id: r.id,
            module: 'PROJECT' as const,
            title: r.title,
            subtitle:
              [r.code, r.partner?.name, r.location]
                .filter(Boolean)
                .join(' · ') || null,
            tag: r.stage,
            projectId: r.id,
            timestamp: r.updatedAt.toISOString(),
          }));
        },
      };
    })(),

    // Terreni: the field reports (note, problem, reporter, project, phase).
    REPORT: (() => {
      const where = (tokens: string[]): Prisma.TerreniReportWhereInput => ({
        deletedAt: null,
        ...everyWord<Prisma.TerreniReportWhereInput>(tokens, (t) => [
          { note: like(t) },
          { problemText: like(t) },
          { reporter: { fullName: like(t) } },
          { project: { title: like(t) } },
          { projectPhase: { templatePhase: { shortTitle: like(t) } } },
        ]),
      });
      return {
        count: (tokens) =>
          this.prisma.terreniReport.count({ where: where(tokens) }),
        find: async (tokens, _userId, skip, take) => {
          const rows = await this.prisma.terreniReport.findMany({
            where: where(tokens),
            orderBy: [{ reportDate: 'desc' }, { submittedAt: 'desc' }],
            skip,
            take,
            select: {
              id: true,
              note: true,
              status: true,
              reportDate: true,
              projectId: true,
              project: { select: { title: true } },
              reporter: { select: { fullName: true } },
              projectPhase: {
                select: {
                  code: true,
                  templatePhase: { select: { nr: true, shortTitle: true } },
                },
              },
            },
          });
          return rows.map((r) => {
            const phase = r.projectPhase.templatePhase;
            return {
              id: r.id,
              module: 'REPORT' as const,
              title:
                r.note?.trim() ||
                `Raport nga terreni · ${phase.nr} ${phase.shortTitle}`,
              subtitle: [
                r.project.title,
                r.reporter.fullName,
                `Faza ${phase.nr} ${phase.shortTitle}`,
              ].join(' · '),
              tag: r.status,
              projectId: r.projectId,
              timestamp: r.reportDate.toISOString(),
            };
          });
        },
      };
    })(),

    PRODUCT: (() => {
      const where = (tokens: string[]): Prisma.ProductWhereInput => ({
        archivedAt: null,
        ...everyWord<Prisma.ProductWhereInput>(tokens, (t) => [
          { name: like(t) },
          { sku: like(t) },
          { location: like(t) },
          { suppliers: { some: { supplier: { name: like(t) } } } },
        ]),
      });
      return {
        count: (tokens) => this.prisma.product.count({ where: where(tokens) }),
        find: async (tokens, _userId, skip, take) => {
          const rows = await this.prisma.product.findMany({
            where: where(tokens),
            orderBy: { name: 'asc' },
            skip,
            take,
            select: {
              id: true,
              name: true,
              sku: true,
              category: true,
              stockQuantity: true,
              updatedAt: true,
            },
          });
          return rows.map((r) => ({
            id: r.id,
            module: 'PRODUCT' as const,
            title: r.name,
            subtitle: `${r.sku} · ${r.stockQuantity} në stok`,
            tag: r.category,
            projectId: null,
            timestamp: r.updatedAt.toISOString(),
          }));
        },
      };
    })(),

    MEETING: (() => {
      const where = (tokens: string[]): Prisma.MeetingWhereInput =>
        everyWord<Prisma.MeetingWhereInput>(tokens, (t) => [
          { title: like(t) },
          { summary: like(t) },
          { rawNotes: like(t) },
          { project: { title: like(t) } },
        ]);
      return {
        count: (tokens) => this.prisma.meeting.count({ where: where(tokens) }),
        find: async (tokens, _userId, skip, take) => {
          const rows = await this.prisma.meeting.findMany({
            where: where(tokens),
            orderBy: { heldAt: 'desc' },
            skip,
            take,
            select: {
              id: true,
              title: true,
              heldAt: true,
              projectId: true,
              project: { select: { title: true } },
            },
          });
          return rows.map((r) => ({
            id: r.id,
            module: 'MEETING' as const,
            title: r.title,
            subtitle: r.project?.title ?? null,
            tag: null,
            projectId: r.projectId,
            timestamp: r.heldAt.toISOString(),
          }));
        },
      };
    })(),

    PERSON: (() => {
      const where = (tokens: string[]): Prisma.EmployeeWhereInput =>
        everyWord<Prisma.EmployeeWhereInput>(tokens, (t) => [
          { fullName: like(t) },
          { email: like(t) },
          { phone: like(t) },
          { role: like(t) },
          { responsibilities: like(t) },
        ]);
      return {
        count: (tokens) => this.prisma.employee.count({ where: where(tokens) }),
        find: async (tokens, _userId, skip, take) => {
          const rows = await this.prisma.employee.findMany({
            where: where(tokens),
            orderBy: { fullName: 'asc' },
            skip,
            take,
            select: {
              id: true,
              fullName: true,
              role: true,
              phone: true,
              department: true,
              updatedAt: true,
            },
          });
          return rows.map((r) => ({
            id: r.id,
            module: 'PERSON' as const,
            title: r.fullName,
            subtitle: [r.role, r.phone].filter(Boolean).join(' · ') || null,
            tag: r.department,
            projectId: null,
            timestamp: r.updatedAt.toISOString(),
          }));
        },
      };
    })(),

    // Notes are private: only the user's own.
    NOTE: (() => {
      const where = (
        tokens: string[],
        userId: number,
      ): Prisma.EngineerNoteWhereInput => ({
        userId,
        ...everyWord<Prisma.EngineerNoteWhereInput>(tokens, (t) => [
          { title: like(t) },
          { body: like(t) },
          { project: { title: like(t) } },
        ]),
      });
      return {
        count: (tokens, userId) =>
          this.prisma.engineerNote.count({ where: where(tokens, userId) }),
        find: async (tokens, userId, skip, take) => {
          const rows = await this.prisma.engineerNote.findMany({
            where: where(tokens, userId),
            orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
            skip,
            take,
            select: {
              id: true,
              title: true,
              body: true,
              updatedAt: true,
              projectId: true,
              project: { select: { title: true } },
            },
          });
          return rows.map((r) => ({
            id: r.id,
            module: 'NOTE' as const,
            title: r.title || r.body.split('\n')[0] || 'Shënim me foto',
            subtitle: r.project?.title ?? null,
            tag: null,
            projectId: r.projectId,
            timestamp: r.updatedAt.toISOString(),
          }));
        },
      };
    })(),
  };

  /**
   * What this person may search: the stock manager (title "Menaxher i
   * stokut", not an admin) only products, like his menu; everyone else
   * all of it.
   */
  private async allowed(userId: number): Promise<readonly SearchModule[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: roleUserSelect,
    });
    return isLogistics(user) ? LOGISTICS_MODULES : SEARCH_MODULES;
  }

  /** The header's preview: the first `limit` of every module that has any. */
  async preview(
    userId: number,
    q: string,
    limit: number,
    asked: readonly SearchModule[] = SEARCH_MODULES,
  ): Promise<SearchPreview> {
    const allowed = await this.allowed(userId);
    const modules = asked.filter((m) => allowed.includes(m));
    const tokens = tokensOf(q);
    if (tokens.length === 0) return { query: q, groups: [] as SearchGroup[] };
    const groups = await Promise.all(
      modules.map(async (module): Promise<SearchGroup> => {
        const finder = this.finders[module];
        const [total, results] = await Promise.all([
          finder.count(tokens, userId),
          finder.find(tokens, userId, 0, limit),
        ]);
        return { module, total, results };
      }),
    );
    return { query: q, groups: groups.filter((g) => g.total > 0) };
  }

  /** One module, a page at a time (the "Shiko të gjitha" page). */
  async module(
    userId: number,
    module: SearchModule,
    q: string,
    page: number,
    pageSize: number,
  ): Promise<SearchPage> {
    const tokens = tokensOf(q);
    const allowed = await this.allowed(userId);
    if (tokens.length === 0 || !allowed.includes(module)) {
      return { query: q, module, total: 0, results: [] as SearchResult[] };
    }
    const finder = this.finders[module];
    const [total, results] = await Promise.all([
      finder.count(tokens, userId),
      finder.find(tokens, userId, (page - 1) * pageSize, pageSize),
    ]);
    return { query: q, module, total, results };
  }
}
