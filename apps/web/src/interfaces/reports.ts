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
