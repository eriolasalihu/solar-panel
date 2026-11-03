// The shape of GET /reports/company. The frontend's copy, with a comment on
// every field, is apps/web/src/interfaces/reports.ts (ICompanyReport): keep
// the two in step.

/** green = in order · orange = careful · red = act today · grey = info. */
export type ReportTone = 'ok' | 'warn' | 'bad' | 'mute';

export interface ReportKpi {
  key: string;
  label: string;
  value: string;
  note: string;
  tone: ReportTone;
}

export interface ReportFunnelStep {
  key: string;
  label: string;
  count: number;
}

export interface ReportProject {
  id: number;
  title: string;
  stageLabel: string;
  progress: number;
  nextStep: string | null;
  manager: string | null;
  status: { label: string; tone: ReportTone };
  valueEur: number | null;
  capacityKw: number | null;
}

export interface ReportWait {
  title: string;
  detail: string;
  badge: string;
  tone: ReportTone;
  link: string | null;
}

export interface ReportPlanItem {
  title: string;
  who: string | null;
  day: string | null;
  link: string | null;
}

export interface CompanyReport {
  company: string;
  week: { number: number; start: Date; end: Date; label: string };
  generatedAt: Date;
  overview: { summary: string; action: string; kpis: ReportKpi[] };
  sales: {
    newLeads: number;
    newLeadsPrevious: number;
    funnel: ReportFunnelStep[];
    conversion: number | null;
    conversionAverage: number | null;
    leadSources: { source: string; label: string; count: number }[];
    offers: { count: number; valueEur: number };
    contracts: { count: number; valueEur: number; capacityKw: number };
    unanswered: { id: number; name: string; days: number }[];
  };
  projects: {
    active: number;
    valueEur: number;
    capacityKw: number;
    list: ReportProject[];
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
    toFollow: {
      id: number;
      number: string;
      project: string;
      amountEur: number;
      openEur: number;
      dueDate: string;
      daysOverdue: number;
    }[];
    expectedNextWeekEur: number;
  };
  stock: {
    products: number;
    warehouses: number;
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
    waits: ReportWait[];
    idleProjects: {
      projectId: number;
      title: string;
      stageLabel: string;
      days: number;
    }[];
    overdueTasks: { title: string; who: string | null; days: number }[];
    overloaded: { name: string; reason: string }[];
  };
  nextWeek: ReportPlanItem[];
}
