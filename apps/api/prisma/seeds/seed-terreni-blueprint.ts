// Seeds the Terreni blueprint template ("Projekte në tokë") from the
// engineer's document, docs/terreni-toke/blueprint-toke.json: 19 phases,
// 51 sub-steps, 51 engineer-check proposals, the options and the sections.
//
//   npm run seed:terreni
//
// Safe to run again: everything is upserted by code (template, phase,
// step) or by (phase, sort) for the checks. A check Rroni already decided
// keeps its status and who decided it; only the text follows the file.
// Nothing is ever deleted here: a phase removed from the file would be a
// new template version, not an edit.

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
  BLUEPRINT_COUNTS,
  BlueprintJson,
} from '../../src/modules/terreni/shared/terreni-blueprint';

export const BLUEPRINT_PATH = join(
  __dirname,
  '../../../../docs/terreni-toke/blueprint-toke.json',
);

export function readBlueprint(path = BLUEPRINT_PATH): BlueprintJson {
  const json = JSON.parse(readFileSync(path, 'utf8')) as BlueprintJson;
  const phases = json.phases.length;
  const steps = json.phases.reduce((n, p) => n + p.steps.length, 0);
  const checks = json.phases.reduce((n, p) => n + p.engineerChecks.length, 0);
  if (
    phases !== BLUEPRINT_COUNTS.phases ||
    steps !== BLUEPRINT_COUNTS.steps ||
    checks !== BLUEPRINT_COUNTS.checks
  ) {
    throw new Error(
      `blueprint-toke.json has ${phases} phases, ${steps} steps, ${checks} checks; ` +
        `expected ${BLUEPRINT_COUNTS.phases}/${BLUEPRINT_COUNTS.steps}/${BLUEPRINT_COUNTS.checks}`,
    );
  }
  return json;
}

/** Lists of objects from the file, as Prisma's Json input. */
const asJson = (value: unknown) => value as Prisma.InputJsonValue;

const section = (key: string) =>
  key === 'para' ? TerreniSection.PARA : TerreniSection.TERREN;
const kind = (key: string) =>
  key === 'unit' ? TerreniStepKind.UNIT : TerreniStepKind.CHECK;

/** Upserts the whole template; returns the template id and the counts. */
export async function seedTerreniBlueprint(
  prisma: PrismaClient,
  json: BlueprintJson = readBlueprint(),
) {
  const template = await prisma.terreniTemplate.upsert({
    where: { code: json.template.code },
    create: {
      code: json.template.code,
      projectType: MountType.TOKE,
      name: json.template.name,
      source: json.template.source,
      createdFrom: json.template.createdFrom,
      version: json.schemaVersion,
      isActive: true,
      quantityKeys: json.quantityKeys,
      options: asJson(json.options),
      sections: asJson(json.sections),
    },
    update: {
      name: json.template.name,
      source: json.template.source,
      createdFrom: json.template.createdFrom,
      version: json.schemaVersion,
      quantityKeys: json.quantityKeys,
      options: asJson(json.options),
      sections: asJson(json.sections),
    },
    select: { id: true },
  });

  let steps = 0;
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
      documentNote: p.documentNote,
      optionKey: p.optionKey,
      responsibleDefault: p.responsibleDefault,
      responsibleIsProposal: p.responsibleIsProposal,
      unitCode: p.unit?.code ?? null,
      unitLabel: p.unit?.label ?? null,
      unitQuantityKey: p.unit?.quantityKey ?? null,
      isSequential: p.sequential,
      isGate: p.isGate,
      risks: p.risks,
      results: asJson(p.results),
      dependsOn: p.dependsOn,
      enables: p.enables,
      documentRemark: p.documentRemark,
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
        shortTitle: s.shortTitle,
        description: s.description,
        descriptionIsProposal: s.descriptionIsProposal,
        kind: kind(s.kind),
        unitCode: s.unit?.code ?? null,
        unitQuantityKey: s.unit?.quantityKey ?? null,
        isEngineerCheck: s.isEngineerCheck,
        isEditableSlot: s.isEditableSlot,
        documentNote: s.documentNote,
        optionKey: s.optionKey,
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

    for (const c of p.engineerChecks) {
      // Status and decision are Rroni's: never overwritten by the file.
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
  return { templateId: template.id, phases: json.phases.length, steps, checks };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedTerreniBlueprint(prisma)
    .then(async (r) => {
      console.log(
        `Terreni blueprint "toke-v1": ${r.phases} phases, ${r.steps} steps, ${r.checks} checks (template #${r.templateId}).`,
      );
      // The roof template rides along (required lazily: that file imports
      // nothing from here, and the ground seed stays usable on its own).
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { seedTerreniKulm } = require('./seed-terreni-kulm') as {
        seedTerreniKulm: (p: PrismaClient) => Promise<Record<string, number>>;
      };
      const k = await seedTerreniKulm(prisma);
      console.log(
        `Terreni blueprint "kulm-v1": ${k.phases} phases, ${k.steps} steps, ${k.guideSteps} guide steps, ${k.checks} checks, ${k.permitSteps} permit steps (template #${k.templateId}).`,
      );
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
