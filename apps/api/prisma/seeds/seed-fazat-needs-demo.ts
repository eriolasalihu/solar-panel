// DEMO data for Fazat dhe përgjegjësit: the default needs ("Çka duhet për
// ta nisur") on the demo projects' phases, the same ones «Nis planin»
// writes from the template (PHASE_DEFAULTS), for plans built before needs
// existed.
//
//   npm run seed:fazat:demo            fill them (a phase that has needs
//                                      already, or is done, is left alone)
//   npm run seed:fazat:demo:remove     remove the ones this seed wrote
//
// Demo projects: the codes with DEMO in them (TERRENI-DEMO-*,
// TERRENI-KULM-DEMO-*, DEMO-RAPORTI-V2) or a title starting «Demo ·»
// (production's Lipjan, Rahovec and Podujevë have PRJ-* codes). A phase already in work gets its
// needs as «Gati» (it could not have started without them). The provider is the person who
// already holds a phase of that kind of work, else nobody yet: «Cakto
// shpejt» fills it by the kind (providerRole). The rows written are kept
// in one TerreniAudit row (action faza.demo.needs), which --remove reads.
//
// Production only with an explicit opt-in, after the Fazat migration:
//   FAZAT_DEMO_IN_PRODUCTION=yes npm run seed:fazat:demo
import {
  PrismaClient,
  TerreniNeedState,
  TerreniPhaseStatus,
} from '@prisma/client';
import {
  phaseDefaults,
  type WorkKind,
} from '../../src/modules/terreni/shared/terreni-fazat';

try {
  process.loadEnvFile();
} catch {
  // No .env file: the variables come from the environment.
}

const url = process.env.DATABASE_URL ?? '';
const PROD = process.env.NODE_ENV === 'production' || /neon\.tech/i.test(url);
if (PROD && process.env.FAZAT_DEMO_IN_PRODUCTION !== 'yes') {
  throw new Error(
    'Fazat demo needs go to production only with FAZAT_DEMO_IN_PRODUCTION=yes.',
  );
}

const ACTION = 'faza.demo.needs';
const now = new Date();
const prisma = new PrismaClient();

const sectionOf = (s: string): 'para' | 'terren' =>
  s === 'PARA' ? 'para' : 'terren';

async function remove() {
  const marks = await prisma.terreniAudit.findMany({
    where: { action: ACTION },
  });
  let count = 0;
  for (const m of marks) {
    const ids = ((m.after as { needIds?: number[] } | null)?.needIds ??
      []) as number[];
    const r = await prisma.terreniPhaseNeed.deleteMany({
      where: { id: { in: ids } },
    });
    count += r.count;
  }
  await prisma.terreniAudit.deleteMany({ where: { action: ACTION } });
  console.log(`Removed ${count} demo needs (${marks.length} projects).`);
}

async function fill() {
  const projects = await prisma.project.findMany({
    where: {
      OR: [{ code: { contains: 'DEMO' } }, { title: { startsWith: 'Demo ·' } }],
      terreniBlueprint: { isNot: null },
    },
    select: {
      id: true,
      title: true,
      terreniBlueprint: { select: { template: { select: { code: true } } } },
    },
    orderBy: { id: 'asc' },
  });
  for (const project of projects) {
    const templateCode = project.terreniBlueprint?.template?.code;
    if (!templateCode) continue;
    const phases = await prisma.terreniPhase.findMany({
      where: { projectId: project.id },
      select: {
        id: true,
        code: true,
        status: true,
        responsibleUserId: true,
        templatePhase: { select: { section: true } },
        _count: { select: { needs: true } },
      },
    });
    const kindOf = (code: string, section: string) =>
      phaseDefaults(templateCode, code, sectionOf(section)).kind;
    // The person of each kind of work already chosen, if any.
    const holder = (kind: WorkKind) =>
      phases.find(
        (x) =>
          x.responsibleUserId &&
          kindOf(x.code, x.templatePhase.section) === kind,
      )?.responsibleUserId ?? null;
    const codes = new Set(phases.map((p) => p.code));
    const needIds: number[] = [];
    await prisma.$transaction(async (tx) => {
      for (const p of phases) {
        if (p._count.needs > 0 || p.status === TerreniPhaseStatus.KRYER) {
          continue;
        }
        const defaults = phaseDefaults(
          templateCode,
          p.code,
          sectionOf(p.templatePhase.section),
        );
        const started = p.status === TerreniPhaseStatus.NE_PUNE;
        let sort = 0;
        for (const n of defaults.needs) {
          if (n.phase && !codes.has(n.phase)) continue;
          const row = await tx.terreniPhaseNeed.create({
            data: {
              projectPhaseId: p.id,
              kind: n.kind,
              text: n.text,
              providerRole: n.provider,
              providerUserId: holder(n.provider),
              sourcePhaseCode: n.phase ?? null,
              sort: sort++,
              // A phase already in work had what it needed.
              ...(started && { state: TerreniNeedState.GATI, doneAt: now }),
            },
            select: { id: true },
          });
          needIds.push(row.id);
        }
      }
      if (needIds.length) {
        await tx.terreniAudit.create({
          data: {
            projectId: project.id,
            tableName: 'TerreniPhaseNeed',
            rowId: String(project.id),
            action: ACTION,
            after: { needIds },
          },
        });
      }
    });
    console.log(
      `${project.title}: ${needIds.length} needs (${templateCode}, ${phases.length} phases)`,
    );
  }
}

const run = process.argv.includes('--remove') ? remove : fill;
run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
