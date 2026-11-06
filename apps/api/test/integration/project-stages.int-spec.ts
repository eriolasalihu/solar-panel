import {
  ChecklistState,
  DealOutcome,
  ProjectStage,
  StockRole,
} from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

describe('Project stages and steps (real database)', () => {
  let t: TestApp;
  let admin: number;

  beforeAll(async () => {
    t = await startTestApp();
    admin = (await t.fixtures.user(StockRole.ADMIN)).id;
  });
  afterAll(() => t.app.close());

  const today = new Date().toISOString().slice(0, 10);

  async function newProject() {
    const res = await t
      .as(admin)
      .post('/projects', {
        title: 'Shtëpi testi',
        newClient: { name: 'Klient testi', type: 'RESIDENTIAL' },
      })
      .expect(201);
    return res.body.id as number;
  }

  const step = (projectId: number, code: string) =>
    t.prisma.projectChecklistItem.findFirstOrThrow({
      where: { projectId, code },
    });

  const tick = async (projectId: number, code: string, state = 'DONE') => {
    const item = await step(projectId, code);
    await t
      .as(admin)
      .patch(`/projects/checklist/${item.id}`, { state })
      .expect(200);
  };

  it('starts every project at stage 1 with the 18 numbered steps', async () => {
    const id = await newProject();
    const project = await t.prisma.project.findUniqueOrThrow({
      where: { id },
      include: {
        checklistItems: { orderBy: [{ stage: 'asc' }, { position: 'asc' }] },
      },
    });
    expect(project.stage).toBe(ProjectStage.REQUEST);
    expect(project.checklistItems.map((i) => i.code)).toEqual([
      '1.1',
      '1.2',
      '2.1',
      '2.2',
      '3.1',
      '3.2',
      '3.3',
      '3.4',
      '4.1',
      '4.2',
      '4.3',
      '4.4',
      '4.5',
      '4.6',
      '5.1',
      '5.2',
      '5.3',
      '5.4',
    ]);
  });

  it('moves on only when the stage’s steps are done', async () => {
    const id = await newProject();
    await t
      .as(admin)
      .post(`/projects/${id}/stage`, { stage: ProjectStage.OFFER })
      .expect(409);

    await tick(id, '1.1');
    await tick(id, '1.2');
    const res = await t
      .as(admin)
      .post(`/projects/${id}/stage`, { stage: ProjectStage.OFFER })
      .expect(200);
    expect(res.body.stage).toBe(ProjectStage.OFFER);
  });

  it('wins the deal when 5.3 Dorëzimi is ticked, and reopens it when unticked', async () => {
    const id = await newProject();
    await t
      .as(admin)
      .post(`/projects/${id}/stage`, {
        stage: ProjectStage.HANDOVER,
        force: true,
        reason: 'Projekt testi',
      })
      .expect(200);

    await tick(id, '5.3');
    let project = await t.prisma.project.findUniqueOrThrow({ where: { id } });
    expect(project.outcome).toBe(DealOutcome.WON);
    expect(project.closedAt).not.toBeNull();

    await tick(id, '5.3', 'TODO');
    project = await t.prisma.project.findUniqueOrThrow({ where: { id } });
    expect(project.outcome).toBe(DealOutcome.OPEN);
    expect(project.closedAt).toBeNull();
  });

  it('wins the deal again when it comes back to stage 5 with 5.3 done', async () => {
    const id = await newProject();
    const to = (stage: ProjectStage) =>
      t
        .as(admin)
        .post(`/projects/${id}/stage`, { stage, force: true, reason: 'Test' })
        .expect(200);
    const outcome = async () =>
      (await t.prisma.project.findUniqueOrThrow({ where: { id } })).outcome;

    // 5.3 ticked by mistake at stage 1: nothing is won yet.
    await tick(id, '5.3');
    expect(await outcome()).toBe(DealOutcome.OPEN);

    await to(ProjectStage.HANDOVER);
    expect(await outcome()).toBe(DealOutcome.WON);

    // Back to installation reopens it; forward again wins it again.
    await to(ProjectStage.INSTALLATION);
    expect(await outcome()).toBe(DealOutcome.OPEN);
    await to(ProjectStage.HANDOVER);
    expect(await outcome()).toBe(DealOutcome.WON);
  });

  it('leaves a deal won without 5.3 alone when other steps change', async () => {
    const id = await newProject();
    await t.prisma.project.update({
      where: { id },
      data: { outcome: DealOutcome.WON, closedAt: new Date() },
    });

    await tick(id, '4.2');
    await tick(id, '4.2', 'TODO');
    const project = await t.prisma.project.findUniqueOrThrow({ where: { id } });
    expect(project.outcome).toBe(DealOutcome.WON);
  });

  it('ticks 3.2 when goods are ordered to the site, 3.3 and 3.4 when they arrive', async () => {
    const id = await newProject();
    const panels = await t.fixtures.product(0);
    const shipment = await t
      .as(admin)
      .post('/stock/shipments', {
        name: 'Direkt në terren',
        projectId: id,
        expectedAt: today,
        lines: [{ productId: panels.id, quantity: 20 }],
      })
      .expect(201);

    expect((await step(id, '3.2')).state).toBe(ChecklistState.DONE);
    expect((await step(id, '3.3')).state).toBe(ChecklistState.TODO);

    await t
      .as(admin)
      .post(`/stock/shipments/${shipment.body.id}/deliver`)
      .expect(200);
    expect((await step(id, '3.3')).state).toBe(ChecklistState.DONE);
    expect((await step(id, '3.4')).state).toBe(ChecklistState.DONE);
  });
});
