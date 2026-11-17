// Albanian words for what an action did, built from the rows it changed:
// "Shtoi produktin «Panel 550 W»", "Fshiu shënimin «Kanalina…»".

type Row = { table: string; op: string; old: unknown; new: unknown };
type Json = Record<string, unknown>;

/** Table → [the record, as in "Shtoi produktin"; a name for messages]. */
const TABLES: Record<string, [string, string]> = {
  Project: ['projektin', 'Projekti'],
  ProjectItem: ['pjesën e projektit', 'Pjesa e projektit'],
  ProjectChecklistItem: ['pikën e listës', 'Pika e listës'],
  ProjectEvent: ['ngjarjen', 'Ngjarja'],
  ProjectReport: ['raportin', 'Raporti'],
  ProjectFile: ['skedarin', 'Skedari'],
  ProjectIssue: ['problemin', 'Problemi'],
  Product: ['produktin', 'Produkti'],
  Warehouse: ['depon', 'Depoja'],
  StockRequest: ['kërkesën për material', 'Kërkesa për material'],
  StockMovement: ['lëvizjen e stokut', 'Lëvizja e stokut'],
  Shipment: ['mallin që po vjen', 'Malli që po vjen'],
  ShipmentLine: ['rreshtin e mallit', 'Rreshti i mallit'],
  DamageReport: ['raportin e dëmit', 'Raporti i dëmit'],
  DamagePhoto: ['foton e dëmit', 'Fotoja e dëmit'],
  Invoice: ['faturën', 'Fatura'],
  Payment: ['pagesën', 'Pagesa'],
  FinanceCost: ['shpenzimin', 'Shpenzimi'],
  EmployeeSalary: ['rrogën', 'Rroga'],
  SalaryPayment: ['pagesën e rrogës', 'Pagesa e rrogës'],
  Lead: ['klientin', 'Klienti'],
  Partner: ['partnerin', 'Partneri'],
  Supplier: ['furnitorin', 'Furnitori'],
  Contractor: ['kontraktorin', 'Kontraktori'],
  Contact: ['kontaktin', 'Kontakti'],
  Employee: ['personin', 'Personi'],
  CompanyRole: ['rolin', 'Roli'],
  ExternalParty: ['palën e jashtme', 'Pala e jashtme'],
  Task: ['detyrën', 'Detyra'],
  Meeting: ['takimin', 'Takimi'],
  Dependency: ['pritjen', 'Pritja'],
  FollowUp: ['rikujtimin', 'Rikujtimi'],
  CalendarEntry: ['ngjarjen në kalendar', 'Ngjarja në kalendar'],
  EngineerNote: ['shënimin', 'Shënimi'],
  EngineerNotePhoto: ['foton e shënimit', 'Fotoja e shënimit'],
  SolarCalculation: ['kalkulimin', 'Kalkulimi'],
  EngineerSettings: ['cilësimet e kalkulimit', 'Cilësimet e kalkulimit'],
  // Terreni (ground parks)
  TerreniReport: ['raportin nga terreni', 'Raporti nga terreni'],
  TerreniReportLine: ['rreshtin e raportit', 'Rreshti i raportit'],
  TerreniReportPhoto: ['foton e raportit', 'Fotoja e raportit'],
  TerreniBlueprint: ['planin e terrenit', 'Plani i terrenit'],
  TerreniPhase: ['fazën e terrenit', 'Faza e terrenit'],
  TerreniStep: ['nënfazën', 'Nënfaza'],
  TerreniPhaseCheck: ['kontrollin e inxhinierit', 'Kontrolli i inxhinierit'],
  TerreniTemplateCheck: ['propozimin e kontrollit', 'Propozimi i kontrollit'],
  TerreniProblem: ['problemin nga terreni', 'Problemi nga terreni'],
  TerreniMember: ['anëtarin e ekipit', 'Anëtari i ekipit'],
  TerreniTable: ['tabelën e hartës', 'Tabela e hartës'],
  TerreniTrenchSegment: ['segmentin e kanalit', 'Segmenti i kanalit'],
  User: ['përdoruesin', 'Përdoruesi'],
};

/** Rows that come with an action but aren't what it was about. */
export const NOISE = new Set([
  'Notification',
  'ProjectActivity',
  'PhaseChange',
  // Terreni's own append-only log of the action.
  'TerreniAudit',
]);
const NAME_FIELDS = [
  'title',
  'name',
  'fullName',
  'number',
  'label',
  'waitingFor',
  'sku',
  'code',
  'body',
];
const VERBS: Record<string, string> = {
  I: 'Shtoi',
  U: 'Ndryshoi',
  D: 'Fshiu',
};

/** "Produkti" — a table's name for messages. */
export const tableLabel = (table: string) =>
  TABLES[table]?.[1] ?? 'Regjistrimi';

/** The record's name or title, shortened; null when it has none. */
export function recordName(row: unknown): string | null {
  if (!row || typeof row !== 'object') return null;
  for (const field of NAME_FIELDS) {
    const value = (row as Json)[field];
    if (typeof value === 'string' && value.trim()) {
      const text = value.trim().split('\n')[0];
      return text.length > 40 ? `${text.slice(0, 40)}…` : text;
    }
  }
  return null;
}

/**
 * "Shtoi produktin «Panel 550 W»" (from the action's main row); `verb`
 * replaces the one from the row's operation ("Riktheu …").
 */
export function actionLabel(rows: Row[], verb?: string): string {
  const main = rows.find((r) => !NOISE.has(r.table)) ?? rows[0];
  if (!main) return 'Veprim pa ndryshime';
  const what = TABLES[main.table]?.[0] ?? 'një regjistrim';
  const name = recordName(main.op === 'D' ? main.old : main.new);
  return `${verb ?? VERBS[main.op] ?? 'Ndryshoi'} ${what}${name ? ` «${name}»` : ''}`;
}

/** "1 ndryshim" / "3 ndryshime". */
export const countLabel = (n: number) =>
  `${n} ${n === 1 ? 'ndryshim' : 'ndryshime'}`;
