import { randomBytes } from 'crypto';
import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Profili i punonjësit, phase 1 (docs/profili/PROFILI-SPEC.md): the flag,
// who sees what (section 9) through the real guards, the encrypted
// personal number, signed document links, the audit rows, and Struktura's
// people becoming owner-only (and never deleted) once the flag is on.
describe('Employee profile · phase 1 (real database)', () => {
  let t: TestApp;
  const before = {
    flag: process.env.EMPLOYEE_PROFILE,
    key: process.env.PROFILE_DATA_KEY,
  };
  let person: number; // the profile under test (Agon)
  let other: number; // someone else
  const u: Record<'owner' | 'self' | 'finance' | 'colleague', number> = {
    owner: 0,
    self: 0,
    finance: 0,
    colleague: 0,
  };
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

  const on = () => {
    process.env.EMPLOYEE_PROFILE = 'true';
  };
  const off = () => {
    process.env.EMPLOYEE_PROFILE = 'false';
  };
  const profile = async (who: number, id = person) =>
    (await t.as(who).get(`/employee-profile/${id}`).expect(200)).body;

  beforeAll(async () => {
    process.env.PROFILE_DATA_KEY = randomBytes(32).toString('base64');
    t = await startTestApp();
    person = (await t.fixtures.employee()).id;
    other = (await t.fixtures.employee()).id;
    u.owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    u.self = (await t.fixtures.user(StockRole.REQUESTER, person)).id;
    u.finance = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.finance },
      data: { customsFinance: true },
    });
    u.colleague = (await t.fixtures.user(StockRole.MANAGER)).id;
  });

  afterAll(async () => {
    for (const [k, v] of [
      ['EMPLOYEE_PROFILE', before.flag],
      ['PROFILE_DATA_KEY', before.key],
    ] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await t.app.close();
  });

  it('is closed while the flag is off, and Struktura works as before', async () => {
    off();
    const me = await t.as(u.owner).get('/employee-profile/me').expect(200);
    expect(me.body).toEqual({
      enabled: false,
      employeeId: null,
      isOwner: false,
    });
    await t.as(u.owner).get(`/employee-profile/${person}`).expect(404);
    // Off: any office login may still edit people, as today.
    await t
      .as(u.colleague)
      .patch(`/employees/${other}`, { phone: '+383 44 000 009' })
      .expect(200);
  });

  it('owners fill the profile, and every change leaves an audit row', async () => {
    on();
    const me = await t.as(u.self).get('/employee-profile/me').expect(200);
    expect(me.body).toEqual({
      enabled: true,
      employeeId: person,
      isOwner: false,
    });

    await t
      .as(u.owner)
      .patch(`/employee-profile/${person}`, {
        fullName: 'Agon Krasniqi',
        role: 'Inxhinier elektrik',
        reportsToId: other,
      })
      .expect(200);
    await t
      .as(u.owner)
      .upload(
        `/employee-profile/${person}/contracts`,
        'file',
        { buffer: pdf, name: 'kontrata.pdf' },
        {
          kind: 'CONTRACT',
          type: 'ME_AFAT',
          number: 'K-2024-004',
          signedOn: '2024-02-26',
          startsOn: '2024-03-01',
          endsOn: '2099-02-28',
          hoursPerWeek: '40',
          noticeDays: '30',
          workplace: 'Prishtinë dhe terreni',
        },
      )
      .expect(201);
    await t
      .as(u.owner)
      .put(`/employee-profile/${person}/personal`, {
        bornOn: '1996-04-14',
        personalNo: '12 3456 4417',
        address: 'Rr. Shembulli 12',
      })
      .expect(200);
    await t
      .as(u.owner)
      .put(`/employee-profile/${person}/duties`, {
        lines: ['Ndjek punën në terren.', 'Kërkon materialin nga stoku.'],
      })
      .expect(200);
    await t
      .as(u.owner)
      .upload(
        `/employee-profile/${person}/documents`,
        'file',
        { buffer: pdf, name: 'leternjoftimi.pdf' },
        { kind: 'LETERNJOFTIM' },
      )
      .expect(201);

    const p = await profile(u.owner);
    expect(p.viewer).toBe('owner');
    expect(p.header).toMatchObject({
      fullName: 'Agon Krasniqi',
      reportsTo: { id: other },
    });
    expect(p.employment.contract).toMatchObject({
      number: 'K-2024-004',
      endsOn: '2099-02-28',
      hoursPerWeek: 40,
    });
    expect(p.employment.duties).toHaveLength(2);
    expect(p.personal.personalNoMasked).toBe('•••• 4417');
    expect(p.documents).toMatchObject({ done: 2, total: 4, missing: 2 });
    expect(p.overview.attention.map((a: { kind: string }) => a.kind)).toEqual([
      'document_missing',
      'document_missing',
    ]);

    // The number is stored encrypted, never in plain text.
    const row = await t.prisma.personalDetails.findUniqueOrThrow({
      where: { employeeId: person },
    });
    expect(row.personalNoEncrypted).toMatch(/^v1:/);
    expect(row.personalNoEncrypted).not.toContain('4417');

    const audit = await t
      .as(u.owner)
      .get(`/employee-profile/${person}/audit`)
      .expect(200);
    expect(audit.body.length).toBeGreaterThanOrEqual(5);
    // The audit names the fields, never the personal values.
    expect(JSON.stringify(audit.body)).not.toContain('4417');
  });

  it('serves documents only through a valid signed link', async () => {
    on();
    const p = await profile(u.owner);
    const url: string = p.employment.contract.document.url;
    const file = await t.as(u.owner).public(url).expect(200);
    expect(file.headers['content-type']).toContain('application/pdf');
    await t
      .as(u.owner)
      .public(url.replace(/sig=[^&]+/, 'sig=forged'))
      .expect(403);
  });

  it('the employee sees all, and changes only their contacts', async () => {
    on();
    const p = await profile(u.self);
    expect(p.viewer).toBe('self');
    expect(p.can.tabs).toEqual([
      'permbledhje',
      'personal',
      'punesimi',
      'pushimet',
      'paga',
      'dokumentet',
    ]);
    expect(p.personal.personalNoMasked).toBe('•••• 4417');
    await t
      .as(u.self)
      .put(`/employee-profile/${person}/personal`, {
        privatePhone: '+383 44 000 003',
        emergencyName: 'Emër Mbiemër',
      })
      .expect(200);
    await t
      .as(u.self)
      .put(`/employee-profile/${person}/personal`, { bornOn: '1990-01-01' })
      .expect(403);
    await t
      .as(u.self)
      .patch(`/employee-profile/${person}`, { role: 'Pronar' })
      .expect(403);
    await t.as(u.self).get(`/employee-profile/${person}/audit`).expect(403);
  });

  it('finance sees the contract and pay papers, nothing personal', async () => {
    on();
    const p = await profile(u.finance);
    expect(p.viewer).toBe('finance');
    expect(p.personal).toBeNull();
    expect(p.employment.contract.number).toBe('K-2024-004');
    const kinds = p.documents.rows.map((r: { kind: string }) => r.kind);
    expect(kinds).not.toContain('LETERNJOFTIM');
    expect(kinds).toContain('KONTRATE');
    expect(p.overview.attention).toBeNull();
  });

  it('a colleague sees the header, duties and platform work only', async () => {
    on();
    const p = await profile(u.colleague);
    expect(p.viewer).toBe('colleague');
    expect(p.can.tabs).toEqual(['punesimi']);
    expect(p.personal).toBeNull();
    expect(p.documents).toBeNull();
    expect(p.overview).toBeNull();
    expect(p.employment.contract).toBeNull();
    expect(p.employment.contracts).toEqual([]);
    expect(p.employment.duties).toHaveLength(2);
    const sums = await t
      .as(u.colleague)
      .get('/employee-profile/summaries')
      .expect(200);
    const mine = sums.body.find(
      (s: { employeeId: number }) => s.employeeId === person,
    );
    expect(mine.contractEndsOn).toBeNull();
    await t
      .as(u.colleague)
      .upload(
        `/employee-profile/${person}/documents`,
        'file',
        { buffer: pdf, name: 'x.pdf' },
        { kind: 'TJETER' },
      )
      .expect(403);
  });

  it('with the flag on, only owners change people, and nobody is deleted', async () => {
    on();
    await t
      .as(u.colleague)
      .patch(`/employees/${other}`, { phone: '+383 44 000 010' })
      .expect(403);
    await t
      .as(u.colleague)
      .post('/employees', {
        fullName: 'X Y',
        role: 'Z',
        department: 'OPERATIONS',
      })
      .expect(403);
    await t.as(u.owner).delete(`/employees/${person}`).expect(409);

    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/larguar`, { leftOn: '2026-12-31' })
      .expect(201);
    const p = await profile(u.owner);
    expect(p.header).toMatchObject({ status: 'LARGUAR', leftOn: '2026-12-31' });
    await t.as(u.owner).post(`/employee-profile/${person}/aktiv`).expect(201);
  });

  it('keeps the private tables out of "Zhbëj"', async () => {
    const rows = await t.prisma.changeRow.count({
      where: {
        table: {
          in: ['PersonalDetails', 'EmployeeDocument', 'EmployeeProfileAudit'],
        },
      },
    });
    expect(rows).toBe(0);
  });
});
