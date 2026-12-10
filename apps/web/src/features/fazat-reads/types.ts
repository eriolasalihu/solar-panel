import type {
  FazatPerson,
  FazaStatus,
  NeedKind,
} from '@/features/terreni/shared/terreni-fazat';

// The read models of /terreni/fazat-reads (Fazat dhe përgjegjësit around
// the plan): Raporti javor, Struktura e kompanisë, Takimet.

export interface LatePhaseItem {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planEnd: string;
  daysLate: number;
  inWork: boolean;
}

export interface LateByPerson {
  person: FazatPerson | null;
  phases: LatePhaseItem[];
}

export interface BlockingNeed {
  kind: NeedKind;
  text: string;
  provider: FazatPerson | null;
  due: string | null;
}

export interface BlockedPhaseItem {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planStart: string | null;
  responsible: FazatPerson | null;
  needs: BlockingNeed[];
  waitsFor: string[];
}

export interface FazatReportRead {
  today: string;
  late: LateByPerson[];
  blocked: BlockedPhaseItem[];
}

export interface LoadWeek {
  start: string;
  end: string;
}

export interface PersonLoad {
  person: FazatPerson;
  weeks: { phases: number; supplies: number }[];
}

export interface FazatLoadRead {
  weeks: LoadWeek[];
  people: PersonLoad[];
}

export interface PhaseBar {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planStart: string;
  planEnd: string;
  status: FazaStatus;
  role: 'pergjegjes' | 'ndihmes';
}

export interface FazatBarsRead {
  bars: PhaseBar[];
}
