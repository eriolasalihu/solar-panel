// DEMO offers for Ofertat (local use only), on top of seed-ofertat-demo.ts
// (the panel, the inverter and the recipe they are priced from).
//
//   npm run seed:ofertat:offers            create six demo offers
//   npm run seed:ofertat:offers:remove     remove them and everything they wrote
//
// The offers go through the real services (create, autosave, send, the
// owner's decision, cancel), so prices, guard runs, events, approvals and the
// owners' notifications are exactly what the app itself would write:
//
//   DRAFT        Fabrikë · Ferizaj, 1,386 panels, grid consent and PVGIS typed
//   DRAFT        Depo · Prishtinë, 400 panels, nothing typed yet
//   PRET_MIRATIM Market · Pejë, sent for approval
//   E_KTHYER     Hotel · Prizren, returned by the owner with a comment
//   E_MIRATUAR   Fermë · Gjilan, approved as an exception (no PDF made)
//   E_ANULUAR    Shkollë · Mitrovicë, cancelled with a note
//
// No PDF, "sent" or client answer: those write files and move a project.
//
// Demo offers are recognisable by a client name ending in " (demo)".
// Ofertat never deletes an offer (database triggers, rule A-14), so removal
// switches the triggers off for its own transaction only
// (session_replication_role = replica, local superuser) and then gives the
// numbers back by resetting OfferCounter to the highest number left.
//
// Spec B-7: demo data never enters production. Like the catalogue demo, the
// script refuses to run against production.
import { NestFactory } from '@nestjs/core';
import {
  OfferApprovalDecision,
  OfferProjectType,
  OfferStartKind,
  PrismaClient,
} from '@prisma/client';
import { AppModule } from '../../src/app.module';
import {
  capabilitiesOf,
  ofertatAccessOf,
  ofertatUserSelect,
  OfertatUser,
} from '../../src/modules/ofertat/ofertat-access';
import { OfertatContext } from '../../src/modules/ofertat/ofertat.guard';
import { OfertatOffersService } from '../../src/modules/ofertat/ofertat-offers.service';
import { OfertatWorkflowService } from '../../src/modules/ofertat/ofertat-workflow.service';

try {
  process.loadEnvFile();
} catch {
  // No .env file: the variables come from the environment.
}

const DEMO = ' (demo)';

/**
 * Spec B-7: demo data stays out of production. The one exception is an
 * explicit, owner-approved run with OFERTAT_DEMO_IN_PRODUCTION=yes. Returns
 * whether this run is against production.
 */
function refuseProduction() {
  const url = process.env.DATABASE_URL ?? '';
  const production =
    process.env.NODE_ENV === 'production' || /neon\.tech/i.test(url);
  if (production && process.env.OFERTAT_DEMO_IN_PRODUCTION !== 'yes') {
    throw new Error(
      'Ofertat demo data never goes to production (spec B-7): refusing to run against this database.',
    );
  }
  if (production)
    console.log('PRODUCTION run (OFERTAT_DEMO_IN_PRODUCTION=yes).');
  return production;
}

type Plan = 'DRAFT' | 'SENT' | 'RETURNED' | 'APPROVED' | 'CANCELLED';

const OFFERS: {
  client: string;
  site: string;
  municipality: string;
  panels: number;
  typed: boolean;
  plan: Plan;
}[] = [
  {
    client: 'Fabrika Demo',
    site: 'Fabrika · Ferizaj',
    municipality: 'Ferizaj',
    panels: 1386,
    typed: true,
    plan: 'DRAFT',
  },
  {
    client: 'Depo Demo',
    site: 'Depo · Prishtinë',
    municipality: 'Prishtinë',
    panels: 400,
    typed: false,
    plan: 'DRAFT',
  },
  {
    client: 'Market Demo',
    site: 'Market · Pejë',
    municipality: 'Pejë',
    panels: 1386,
    typed: true,
    plan: 'SENT',
  },
  {
    client: 'Hotel Demo',
    site: 'Hotel · Prizren',
    municipality: 'Prizren',
    panels: 900,
    typed: true,
    plan: 'RETURNED',
  },
  {
    client: 'Ferma Demo',
    site: 'Ferma · Gjilan',
    municipality: 'Gjilan',
    panels: 1200,
    typed: true,
    plan: 'APPROVED',
  },
  {
    client: 'Shkolla Demo',
    site: 'Shkolla · Mitrovicë',
    municipality: 'Mitrovicë',
    panels: 600,
    typed: true,
    plan: 'CANCELLED',
  },
];

const contextOf = (user: OfertatUser): OfertatContext => {
  const access = ofertatAccessOf(user);
  return { user, access, can: capabilitiesOf(access) } as OfertatContext;
};

// ---------- Create ----------

async function create() {
  const production = refuseProduction();
  // Production: no decision under an owner's name they never made. One
  // draft, one sent for approval (the owners decide it themselves), one
  // cancelled.
  const plans = production
    ? OFFERS.filter((o) =>
        ['Fabrika Demo', 'Market Demo', 'Shkolla Demo'].includes(o.client),
      )
    : OFFERS;
  process.env.OFERTAT_V1 = 'true';
  const prisma = new PrismaClient();
  let users: OfertatUser[];
  try {
    if (
      await prisma.offer.count({ where: { clientName: { endsWith: DEMO } } })
    ) {
      throw new Error(
        'Demo offers are already there. Remove them first: npm run seed:ofertat:offers:remove',
      );
    }
    if (
      !(await prisma.product.count({
        where: { sku: { startsWith: 'DEMO-OF-' } },
      }))
    ) {
      throw new Error('Seed the catalogue first: npm run seed:ofertat:demo');
    }
    users = (await prisma.user.findMany({
      where: { active: true },
      select: ofertatUserSelect,
      orderBy: { id: 'asc' },
    })) as OfertatUser[];
  } finally {
    await prisma.$disconnect();
  }
  const owner = users.find((u) => ofertatAccessOf(u) === 'PRONAR');
  // The author must not be the owner who decides (A-8).
  const author =
    users.find((u) => ['ADMIN', 'KRYESOR'].includes(ofertatAccessOf(u))) ??
    users.find((u) => ofertatAccessOf(u) === 'PRONAR' && u.id !== owner?.id);
  if (!owner || !author) {
    throw new Error(
      'Needs an active owner (employee role "Pronar") and another user who can price offers.',
    );
  }
  const asAuthor = contextOf(author);
  const asOwner = contextOf(owner);
  console.log(`Author: ${author.fullName} · deciding owner: ${owner.fullName}`);

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
  });
  try {
    const offers = app.get(OfertatOffersService);
    const workflow = app.get(OfertatWorkflowService);

    for (const o of plans) {
      const created = (await offers.create(asAuthor, {
        start: OfferStartKind.ZERO,
        projectType: OfferProjectType.KULM,
        roofType: 'panel_sandwich',
        panelCount: o.panels,
      })) as { id: number; number: string };
      const page = await offers.get(asAuthor, created.id);
      await offers.save(asAuthor, created.id, {
        versionId: page.version.id,
        draft: {
          ...page.draft,
          clientName: o.client + DEMO,
          siteName: o.site,
          municipality: o.municipality,
          ...(o.typed
            ? {
                gridConsentKw: '900',
                pvgisKwhKwp: '1290',
                promisedKwhKwp: '1290',
              }
            : {}),
        },
      });
      const p = await offers.get(asAuthor, created.id);
      const route = p.server.summary.route as string;
      let status = 'DRAFT';

      if (o.plan !== 'DRAFT' && o.plan !== 'CANCELLED') {
        if (route === 'shkalla_0' || route === 'bllokuar') {
          console.log(
            `  ${created.number}: guard route ${route}, left as a draft.`,
          );
        } else {
          await workflow.send(asAuthor, created.id, {
            versionId: p.version.id,
            reason: 'Klienti ka edhe dy objekte të tjera për 2027.',
            acceptCondition: true,
          });
          status = 'PRET_MIRATIM';
          if (o.plan === 'RETURNED') {
            await workflow.decide(asOwner, created.id, {
              versionId: p.version.id,
              decision: OfferApprovalDecision.RETURNED,
              reason: 'Ule koston e montimit dhe ktheje përsëri.',
            });
            status = 'E_KTHYER';
          } else if (o.plan === 'APPROVED') {
            await workflow.decide(asOwner, created.id, {
              versionId: p.version.id,
              decision: OfferApprovalDecision.APPROVED_EXCEPTION,
              reason: 'E pranoj për këtë ofertë.',
            });
            status = 'E_MIRATUAR';
          }
        }
      }
      if (o.plan === 'CANCELLED') {
        await workflow.cancel(asAuthor, created.id, {
          note: 'Klienti e shtyu projektin për vitin tjetër.',
        });
        status = 'E_ANULUAR';
      }
      const { pass, total } = p.server.summary as {
        pass: number;
        total: number;
      };
      console.log(
        `  ${created.number} · ${o.site} · ${o.panels} panele · ${pass}/${total} · ${route} → ${status}`,
      );
    }
    console.log(`Ofertat demo offers created (${plans.length}).`);
  } finally {
    await app.close();
  }
}

// ---------- Remove ----------

async function remove() {
  if (refuseProduction()) {
    throw new Error(
      'Offers are never deleted in production (A-14): cancel them in the app instead.',
    );
  }
  const prisma = new PrismaClient();
  try {
    const demo = await prisma.offer.findMany({
      where: { clientName: { endsWith: DEMO } },
      select: { id: true },
    });
    const ids = demo.map((o) => o.id);
    if (!ids.length) {
      console.log('No demo offers to remove.');
      return;
    }
    await prisma.$transaction(async (tx) => {
      // Ofertat's no-delete and append-only triggers, off for this
      // transaction only.
      await tx.$executeRawUnsafe(
        `SET LOCAL session_replication_role = replica`,
      );
      const versions = (
        await tx.offerVersion.findMany({
          where: { offerId: { in: ids } },
          select: { id: true },
        })
      ).map((v) => v.id);
      const runs = (
        await tx.guardRun.findMany({
          where: { versionId: { in: versions } },
          select: { id: true },
        })
      ).map((r) => r.id);
      await tx.guardResult.deleteMany({ where: { runId: { in: runs } } });
      await tx.guardRun.deleteMany({ where: { id: { in: runs } } });
      await tx.offerApproval.deleteMany({
        where: { versionId: { in: versions } },
      });
      await tx.offerLine.deleteMany({ where: { versionId: { in: versions } } });
      await tx.offerTechSheet.deleteMany({
        where: { versionId: { in: versions } },
      });
      await tx.offerEvent.deleteMany({ where: { offerId: { in: ids } } });
      await tx.offerClientAnswer.deleteMany({
        where: { offerId: { in: ids } },
      });
      await tx.offerDocument.deleteMany({ where: { offerId: { in: ids } } });
      await tx.offerVersion.deleteMany({ where: { id: { in: versions } } });
      await tx.offer.deleteMany({ where: { id: { in: ids } } });
      // The owners' and editors' notifications about these offers.
      const notes = await tx.notification.deleteMany({
        where: {
          OR: ids.map((id) => ({
            OR: [
              { link: `/ofertat/${id}` },
              { link: { startsWith: `/ofertat/${id}/` } },
              { link: { startsWith: `/ofertat/${id}?` } },
            ],
          })),
        },
      });
      // Give the numbers back: the counter goes to the highest number left.
      for (const c of await tx.offerCounter.findMany()) {
        const left = await tx.offer.findMany({
          where: { year: c.year },
          select: { number: true },
        });
        const last = Math.max(
          0,
          ...left.map((o) => Number(o.number.split('-').pop()) || 0),
        );
        if (last === 0)
          await tx.offerCounter.delete({ where: { year: c.year } });
        else
          await tx.offerCounter.update({
            where: { year: c.year },
            data: { last },
          });
      }
      console.log(
        `Ofertat demo offers removed (${ids.length} offers, ${versions.length} versions, ${runs.length} guard runs, ${notes.count} notifications).`,
      );
    });
  } finally {
    await prisma.$disconnect();
  }
}

const run = process.argv.includes('--remove') ? remove : create;
run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
