/**
 * Adds a handful of partners and projects to whichever database DATABASE_URL
 * points at. Additive only — it creates rows and never deletes or updates
 * anything, so it is safe to run against a database that already holds work.
 *
 *   DATABASE_URL="…" npx ts-node --transpile-only prisma/seeds/add-projects.ts
 *
 * Project codes follow the PRJ-<year>-<nnn> convention and continue from the
 * highest number already in the table.
 */
import {
  DealOutcome,
  DealPhase,
  GridConnection,
  PartnerType,
  Prisma,
  PrismaClient,
  ProjectStage,
  SiteType,
} from '@prisma/client';
import { STAGES } from '../../src/common/phases';

const prisma = new PrismaClient();

const NEW_PARTNERS = [
  {
    name: 'Ndërtimi Alba Sh.p.k.',
    type: PartnerType.BUSINESS,
    city: 'Prishtinë',
    contactName: 'Besnik Gashi',
    phone: '+383 44 221 440',
  },
  {
    name: 'Ferma Bujqësore Drini',
    type: PartnerType.BUSINESS,
    city: 'Gjakovë',
    contactName: 'Lulzim Berisha',
    phone: '+383 49 118 206',
  },
  {
    name: 'Komuna e Prizrenit',
    type: PartnerType.PUBLIC_INSTITUTION,
    city: 'Prizren',
    contactName: 'Arbana Hoxha',
    phone: '+383 38 606 112',
  },
  {
    name: 'Familja Krasniqi',
    type: PartnerType.RESIDENTIAL,
    city: 'Pejë',
    contactName: 'Driton Krasniqi',
    phone: '+383 45 903 517',
  },
] as const;

type ProjectSpec = Omit<
  Prisma.ProjectUncheckedCreateInput,
  'code' | 'partnerId' | 'outcome' | 'capacityKw' | 'valueEur' | 'batteryKwh'
> & {
  partner: (typeof NEW_PARTNERS)[number]['name'];
  capacityKw: number;
  valueEur: number;
  batteryKwh?: number;
};

/** Each project is keyed to a partner by name, resolved after the upsert. */
const NEW_PROJECTS: readonly ProjectSpec[] = [
  {
    partner: 'Ndërtimi Alba Sh.p.k.',
    title: 'Depo Alba, çati industriale 120 kW',
    stage: ProjectStage.OFFER,
    phase: DealPhase.QUOTE_CONTRACT,
    siteType: SiteType.INDUSTRY,
    siteDescription: 'Hala e depos, çati trapezoidale',
    location: 'Prishtinë, Zona Industriale',
    capacityKw: 120,
    valueEur: 86400,
    panels: '218 × 550 W bifacial',
    inverter: 'On-grid, trefazor 110 kW',
    connection: GridConnection.ON_GRID,
    monthlyConsumptionKwh: 14200,
    contactName: 'Besnik Gashi',
    contactPhone: '+383 44 221 440',
    nextStep: 'Dërgo ofertën e rishikuar me dy opsione inverteri',
  },
  {
    partner: 'Ferma Bujqësore Drini',
    title: 'Ferma Drini, sistem hibrid 45 kW',
    stage: ProjectStage.OFFER,
    phase: DealPhase.PERMITS_GRID,
    siteType: SiteType.AGRICULTURE,
    siteDescription: 'Çati e stallës dhe tokë e lirë pranë saj',
    location: 'Gjakovë, Rrugë e Ponoshecit',
    capacityKw: 45,
    valueEur: 38500,
    panels: '82 × 550 W',
    inverter: 'Hibrid, trefazor 40 kW',
    connection: GridConnection.HYBRID,
    batteryKwh: 30,
    monthlyConsumptionKwh: 5600,
    contactName: 'Lulzim Berisha',
    contactPhone: '+383 49 118 206',
    nextStep: 'Dorëzo dokumentet për lejen e lidhjes në KEDS',
  },
  {
    partner: 'Komuna e Prizrenit',
    title: 'Shkolla "Motrat Qiriazi", 60 kW',
    stage: ProjectStage.HANDOVER,
    phase: DealPhase.PERMITS_GRID,
    siteType: SiteType.EDUCATION,
    siteDescription: 'Çati e sheshtë, tri blloqe',
    location: 'Prizren, Qendër',
    capacityKw: 60,
    valueEur: 51200,
    panels: '110 × 550 W',
    inverter: 'On-grid, trefazor 50 kW',
    connection: GridConnection.ON_GRID,
    monthlyConsumptionKwh: 7300,
    contactName: 'Arbana Hoxha',
    contactPhone: '+383 38 606 112',
    nextStep: 'Pritet aprovimi i komisionit komunal',
  },
  {
    partner: 'Familja Krasniqi',
    title: 'Shtëpi Krasniqi, 8 kW me bateri',
    stage: ProjectStage.INSTALLATION,
    phase: DealPhase.INSTALLATION,
    siteType: SiteType.HOME,
    siteDescription: 'Çati e pjerrët, orientim jug-perëndim',
    location: 'Pejë, Lagjja Karagaç',
    capacityKw: 8,
    valueEur: 7900,
    panels: '15 × 550 W',
    inverter: 'Hibrid, njëfazor 8 kW',
    connection: GridConnection.HYBRID,
    batteryKwh: 10,
    monthlyConsumptionKwh: 820,
    contactName: 'Driton Krasniqi',
    contactPhone: '+383 45 903 517',
    nextStep: 'Montimi i strukturës, dita 2',
  },
  {
    partner: 'Ndërtimi Alba Sh.p.k.',
    title: 'Zyrat Alba, 25 kW',
    stage: ProjectStage.REQUEST,
    phase: DealPhase.SURVEY_DESIGN,
    siteType: SiteType.BUSINESS,
    siteDescription: 'Ndërtesë zyrash, çati e sheshtë me ballkon teknik',
    location: 'Prishtinë, Dardani',
    capacityKw: 25,
    valueEur: 21800,
    panels: '46 × 550 W',
    inverter: 'On-grid, trefazor 20 kW',
    connection: GridConnection.ON_GRID,
    monthlyConsumptionKwh: 3100,
    contactName: 'Besnik Gashi',
    contactPhone: '+383 44 221 440',
    nextStep: 'Matja e çatisë, caktuar të enjten',
  },
  {
    partner: 'Komuna e Prizrenit',
    title: 'Qendra Sportive, 95 kW',
    stage: ProjectStage.HANDOVER,
    phase: DealPhase.COMMISSIONING,
    siteType: SiteType.PUBLIC,
    siteDescription: 'Çati metalike e sallës sportive',
    location: 'Prizren, Rruga e Shkronjave',
    capacityKw: 95,
    valueEur: 72400,
    panels: '173 × 550 W',
    inverter: 'On-grid, trefazor 90 kW',
    connection: GridConnection.ON_GRID,
    monthlyConsumptionKwh: 11800,
    contactName: 'Arbana Hoxha',
    contactPhone: '+383 38 606 112',
    nextStep: 'Dorëzimi i dosjes teknike dhe trajnimi i stafit',
  },
];

/** PRJ-<year>-<nnn>, continuing from the highest number already stored. */
async function nextCodes(count: number): Promise<string[]> {
  const year = new Date().getFullYear();
  const prefix = `PRJ-${year}-`;
  const existing = await prisma.project.findMany({
    where: { code: { startsWith: prefix } },
    select: { code: true },
  });
  const highest = existing.reduce((max, { code }) => {
    const n = Number(code.slice(prefix.length));
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return Array.from(
    { length: count },
    (_, i) => `${prefix}${String(highest + 1 + i).padStart(3, '0')}`,
  );
}

async function main() {
  // Partners first: a project cannot exist without one.
  const partnerIds = new Map<string, number>();
  for (const p of NEW_PARTNERS) {
    const existing = await prisma.partner.findFirst({
      where: { name: p.name },
      select: { id: true },
    });
    if (existing) {
      partnerIds.set(p.name, existing.id);
      console.log(`partner i njohur: ${p.name} (id ${existing.id})`);
      continue;
    }
    const created = await prisma.partner.create({
      data: { ...p },
      select: { id: true },
    });
    partnerIds.set(p.name, created.id);
    console.log(`partner i ri:     ${p.name} (id ${created.id})`);
  }

  const codes = await nextCodes(NEW_PROJECTS.length);

  for (const [i, spec] of NEW_PROJECTS.entries()) {
    const { partner, capacityKw, valueEur, batteryKwh, ...rest } = spec;
    const partnerId = partnerIds.get(partner);
    if (partnerId === undefined) throw new Error(`Pa partner: ${partner}`);

    const project = await prisma.project.create({
      data: {
        ...rest,
        code: codes[i]!,
        partnerId,
        capacityKw,
        valueEur,
        ...(batteryKwh === undefined ? {} : { batteryKwh }),
        outcome: DealOutcome.OPEN,
        // The same start as ProjectsService.createProject: every stage's
        // numbered steps, the first phase entry and the history line.
        checklistItems: {
          create: STAGES.flatMap((s) =>
            s.checklist.map((step, position) => ({
              stage: s.key,
              code: step.code,
              label: step.label,
              position,
            })),
          ),
        },
        phaseChanges: { create: { toPhase: rest.phase ?? DealPhase.LEAD } },
        activities: { create: { text: 'Projekti u krijua' } },
      },
      select: { id: true, code: true, title: true },
    });
    console.log(`projekt:          ${project.code}  ${project.title}`);
  }

  const total = await prisma.project.count();
  console.log(`\nProjekte gjithsej: ${total}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
