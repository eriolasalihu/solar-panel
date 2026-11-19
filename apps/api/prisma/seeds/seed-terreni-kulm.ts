// Seeds the roof template ("Projekte në kulm", kulm-v1) from the pack,
// docs/terreni-kulm/blueprint-kulm.json: 13 phases, 41 sub-phases, 54
// engineer-check proposals, 33 proposed guide steps, the gate and the
// parallel track "Leja dhe kyçja" (7 steps).
//
//   npm run seed:terreni        (seeds the ground and the roof template)
//
// Same pattern as the ground seed (seed-terreni-blueprint.ts): everything
// is upserted by code, a check the engineer already decided keeps its
// status, nothing is ever deleted. Phase and step codes repeat across
// templates (P1, F3.1 exist in both), so every lookup is scoped by the
// template's id.
//
// The guide steps of a checklist guide (7.1, 7.7: the document does not
// split these phases) are also stored as template steps with isGuide, so
// they are ticked and counted like sub-phases; the guide itself (title,
// intro, texts) stays on the phase as JSON.

import {
  MountType,
  Prisma,
  PrismaClient,
  TerreniSection,
  TerreniStepKind,
} from '@prisma/client';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  guideChecklistSteps,
  KULM_COUNTS,
  KulmBlueprintJson,
  unitWord,
} from '../../src/modules/terreni/shared/terreni-kulm';

export const KULM_BLUEPRINT_PATH = join(
  __dirname,
  '../../../../docs/terreni-kulm/blueprint-kulm.json',
);

export function countKulm(json: KulmBlueprintJson) {
  return {
    phases: json.phases.length,
    steps: json.phases.reduce((n, p) => n + p.steps.length, 0),
    checks: json.phases.reduce((n, p) => n + p.checks.length, 0),
    guideSteps: json.phases.reduce(
      (n, p) => n + (p.guideSteps?.steps.length ?? 0),
      0,
    ),
    permitSteps: json.parallelTrack.steps.length,
  };
}

export function readKulmBlueprint(
  path = KULM_BLUEPRINT_PATH,
): KulmBlueprintJson {
  const json = JSON.parse(readFileSync(path, 'utf8')) as KulmBlueprintJson;
  const got = countKulm(json);
  for (const key of Object.keys(KULM_COUNTS) as (keyof typeof KULM_COUNTS)[]) {
    if (got[key] !== KULM_COUNTS[key]) {
      throw new Error(
        `blueprint-kulm.json has ${got[key]} ${key}; expected ${KULM_COUNTS[key]}`,
      );
    }
  }
  return json;
}

const asJson = (value: unknown) => value as Prisma.InputJsonValue;

const section = (key: string) =>
  key === 'para' ? TerreniSection.PARA : TerreniSection.TERREN;
const kind = (key: string) =>
  key === 'unit' ? TerreniStepKind.UNIT : TerreniStepKind.CHECK;

const MOUNT_TYPES: Record<string, MountType> = {
  toke: MountType.TOKE,
  kulm: MountType.KULM,
  fabrike: MountType.FABRIKE,
  shtepi: MountType.SHTEPI,
};

/** Upserts the whole roof template; returns the template id and the counts. */
export async function seedTerreniKulm(
  prisma: PrismaClient,
  json: KulmBlueprintJson = readKulmBlueprint(),
) {
  const projectTypes = json.template.projectTypes.map((t) => {
    const type = MOUNT_TYPES[t];
    if (!type) throw new Error(`Unknown project type "${t}"`);
    return type;
  });
  // The sections in the shape the ground template stores them.
  const sections = json.sections.map((s) => ({
    key: s.id,
    label: s.name,
    subtitle: s.subtitle,
    description: '',
  }));
  const shared = {
    name: json.template.name,
    source: json.template.source,
    createdFrom: json.template.note,
    version: json.template.version,
    quantityKeys: json.quantityKeys.map((q) => q.key),
    quantityLabels: asJson(json.quantityKeys),
    options: asJson([]),
    sections: asJson(sections),
    projectTypes,
    gate: asJson(json.gate),
    parallelTrack: asJson(json.parallelTrack),
  };
  const template = await prisma.terreniTemplate.upsert({
    where: { code: json.template.code },
    create: {
      code: json.template.code,
      projectType: projectTypes[0] ?? MountType.KULM,
      isActive: true,
      ...shared,
    },
    update: shared,
    select: { id: true },
  });

  let steps = 0;
  let guideSteps = 0;
  let checks = 0;
  for (const p of json.phases) {
    const data = {
      section: section(p.section),
      nr: p.nr,
      ref: p.ref,
      sort: p.sort,
      title: p.title,
      shortTitle: p.shortTitle,
      subtitle: p.subtitle,
      documentNote: null,
      optionKey: p.optionKey,
      responsibleDefault: p.responsibleDefault,
      responsibleIsProposal: p.responsibleIsProposal,
      // The word the screens print ("U-profila"), not the quantity key.
      unitCode: unitWord(json.quantityKeys, p.unitQuantityKey),
      unitLabel: p.unitLabel,
      unitQuantityKey: p.unitQuantityKey,
      isSequential: p.isSequential,
      isGate: p.code === json.gate.afterPhase,
      risks: p.risks,
      results: asJson(p.results),
      dependsOn: p.dependsOn,
      enables: [],
      documentRemark: null,
      why: p.why,
      whyIsProposal: p.whyIsProposal,
      safetyNote: p.safetyNote,
      questionNote: p.questionNote,
      progressRule: p.progressRule,
      guide: p.guideSteps ? asJson(p.guideSteps) : Prisma.JsonNull,
      reportingUnitText: p.reportingUnitText,
      dependsOnText: p.dependsOnText,
      enablesText: p.enablesText,
    };
    const phase = await prisma.terreniTemplatePhase.upsert({
      where: { templateId_code: { templateId: template.id, code: p.code } },
      create: { templateId: template.id, code: p.code, ...data },
      update: data,
      select: { id: true },
    });

    for (const s of p.steps) {
      const stepData = {
        nr: s.nr,
        ref: s.ref,
        sort: s.sort,
        title: s.title,
        shortTitle: null,
        description: s.description,
        descriptionIsProposal: s.descriptionIsProposal,
        kind: kind(s.kind),
        unitCode: unitWord(json.quantityKeys, s.unitQuantityKey, s.unitLabel),
        unitLabel: s.unitLabel,
        unitQuantityKey: s.unitQuantityKey,
        isEngineerCheck: s.isEngineerCheck,
        isEditableSlot: s.isEditableSlot,
        documentNote: null,
        optionKey: null,
        howTo: asJson(s.howTo ?? []),
        howToLabel: s.howToLabel,
        record: s.record,
        isQuestion: s.isQuestion,
        questionNote: s.questionNote,
        conditionTag: s.conditionTag,
        isGuide: false,
      };
      await prisma.terreniTemplateStep.upsert({
        where: {
          templatePhaseId_code: { templatePhaseId: phase.id, code: s.code },
        },
        create: { templatePhaseId: phase.id, code: s.code, ...stepData },
        update: stepData,
      });
      steps += 1;
    }

    guideSteps += p.guideSteps?.steps.length ?? 0;
    for (const g of guideChecklistSteps(p.guideSteps)) {
      const stepData = {
        nr: String(g.sort),
        ref: '',
        sort: g.sort,
        title: g.text,
        shortTitle: null,
        description: null,
        descriptionIsProposal: true,
        kind: TerreniStepKind.CHECK,
        isGuide: true,
      };
      await prisma.terreniTemplateStep.upsert({
        where: {
          templatePhaseId_code: { templatePhaseId: phase.id, code: g.code },
        },
        create: { templatePhaseId: phase.id, code: g.code, ...stepData },
        update: stepData,
      });
    }

    for (const c of p.checks) {
      // Status and decision are the engineer's: never overwritten by the file.
      await prisma.terreniTemplateCheck.upsert({
        where: {
          templatePhaseId_sort: { templatePhaseId: phase.id, sort: c.sort },
        },
        create: {
          templatePhaseId: phase.id,
          sort: c.sort,
          text: c.text,
          isProposal: c.isProposal,
          status: c.isProposal ? 'PROPOZIM' : 'MIRATUAR',
        },
        update: { text: c.text, isProposal: c.isProposal },
      });
      checks += 1;
    }
  }
  return {
    templateId: template.id,
    phases: json.phases.length,
    steps,
    guideSteps,
    checks,
    permitSteps: json.parallelTrack.steps.length,
  };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedTerreniKulm(prisma)
    .then((r) => {
      console.log(
        `Terreni blueprint "kulm-v1": ${r.phases} phases, ${r.steps} steps, ${r.guideSteps} guide steps, ${r.checks} checks, ${r.permitSteps} permit steps (template #${r.templateId}).`,
      );
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
