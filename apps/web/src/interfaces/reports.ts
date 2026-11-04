import type { PhaseBlock } from './deals';

export interface IWeeklyReport {
  company: string;
  week: { number: number; start: string; end: string; label: string };
  generatedAt: string;
  summary: string;
  action: string;
  moved: { projectId: number; text: string }[];
  stuck: {
    projectId: number | null;
    title: string;
    detail: string;
    days: number;
  }[];
  risks: string[];
  pipelineByBlock: IBlockPipeline[];
  glance: IWeekGlance;
}

export interface IBlockPipeline {
  block: PhaseBlock;
  label: string;
  deals: number;
  valueEur: number;
  capacityKw: number;
}

export interface IWeekGlance {
  activeDeals: number;
  valueInPipeline: number;
  openTasks: number;
  overdueTasks: number;
  meetingsThisWeek: number;
  waitingItems: number;
  wonThisWeek: number;
}

export interface MailStatus {
  configured: boolean;
  missing: string[];
}

// ---------- Company report ("Raport", 6 tabs) ----------
// GET /reports/company?date=yyyy-MM-dd → ICompanyReport, for the ISO week
// (Monday–Sunday) that contains `date` (default: this week). Every number
// is computed from the database; "this week" = inside that week.

/** green = in order · orange = careful · red = act today · grey = info. */
export type ReportTone = 'ok' | 'warn' | 'bad' | 'mute';

export interface IReportKpi {
  /** Stable key: 'leads' | 'offers' | 'contracts' | 'activeProjects' | 'collected' | 'stock'. */
  key: string;
  label: string;
  /** Already formatted: "9", "€24.800". */
  value: string;
  /** One short line under the number: "+3 nga java e kaluar". */
  note: string;
  tone: ReportTone;
}

export interface IReportFunnelStep {
  /** The step: '1.1' Kërkesa, '1.2' Vizita, '2.1' Oferta, '2.2' Kontrata. */
  key: string;
  label: string;
  count: number;
}

export interface IReportProject {
  id: number;
  title: string;
  /** The stage's Albanian name, e.g. "Instalimi". */
  stageLabel: string;
  /** 0–100: how far along the 5 stages. */
  progress: number;
  nextStep: string | null;
  manager: string | null;
  status: { label: string; tone: ReportTone };
  valueEur: number | null;
  capacityKw: number | null;
}

export interface IReportWait {
  /** Who or what we wait for: "KEDS – leja e kyçjes". */
  title: string;
  /** The project / product / invoice it is about. */
  detail: string;
  /** "12 ditë", "pritet 29.10". */
  badge: string;
  tone: ReportTone;
  /** Where it opens in the app, if anywhere: "/projects/12". */
  link: string | null;
}

export interface IReportPlanItem {
  title: string;
  who: string | null;
  /** "e hënë", "e martë"; null = no day. */
  day: string | null;
  link: string | null;
}

export interface ICompanyReport {
  company: string;
  week: { number: number; start: string; end: string; label: string };
  generatedAt: string;

  overview: {
    /** Two plain sentences about the week. */
    summary: string;
    /** The single most important step. */
    action: string;
    kpis: IReportKpi[];
  };

  sales: {
    newLeads: number;
    /** Same count, the week before. */
    newLeadsPrevious: number;
    funnel: IReportFunnelStep[];
    /** Contracts ÷ requests this week, 0–100; null when no requests. */
    conversion: number | null;
    /** The same ratio over the last 4 weeks. */
    conversionAverage: number | null;
    leadSources: { source: string; label: string; count: number }[];
    offers: { count: number; valueEur: number };
    contracts: { count: number; valueEur: number; capacityKw: number };
    /** Leads still NEW after 2 days. */
    unanswered: { id: number; name: string; days: number }[];
  };

  projects: {
    active: number;
    valueEur: number;
    capacityKw: number;
    list: IReportProject[];
    /** What moved this week, one sentence each. */
    moved: { projectId: number; text: string }[];
    field: { submitted: number; approved: number; returned: number };
    openIssues: {
      projectId: number;
      project: string;
      title: string;
      days: number;
    }[];
  };

  money: {
    invoicedEur: number;
    invoicedCount: number;
    collectedEur: number;
    paymentsCount: number;
    overdueEur: number;
    overdueCount: number;
    /** Unpaid invoices to follow, overdue first. */
    toFollow: {
      id: number;
      number: string;
      project: string;
      amountEur: number;
      /** Still unpaid. */
      openEur: number;
      dueDate: string;
      daysOverdue: number;
    }[];
    /** Unpaid amounts due next week. */
    expectedNextWeekEur: number;
  };

  stock: {
    products: number;
    warehouses: number;
    /** Out of stock or below the minimum, worst first. */
    attention: {
      productId: number;
      name: string;
      free: string;
      minimum: string;
      status: { label: string; tone: ReportTone };
      todo: string;
    }[];
    requests: { total: number; approved: number; pending: number };
    incoming: { name: string; expectedAt: string; lines: string }[];
    damagedWaiting: number;
  };

  blockers: {
    waits: IReportWait[];
    /** Open projects with no stage move for 21+ days. */
    idleProjects: {
      projectId: number;
      title: string;
      stageLabel: string;
      days: number;
    }[];
    overdueTasks: { title: string; who: string | null; days: number }[];
    overloaded: { name: string; reason: string }[];
  };

  /** Next week: open tasks and planned events due then, plus the action. */
  nextWeek: IReportPlanItem[];
}
