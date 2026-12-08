import { ContractKind, EmployeeDocKind, StockRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import {
  PAY_DOCUMENT_KINDS,
  PROFILE_TABS,
  profileCan,
  viewerOf,
} from './employee-profile.access';
import {
  attention,
  currentContract,
  daysUntil,
  documentChecklist,
  firstStart,
  PROFILE_SETTINGS,
  tenureText,
} from './engine/profile-engine';
import { decryptText, encryptText, last4 } from './profile-crypto';

const K = EmployeeDocKind;
const REQUIRED = PROFILE_SETTINGS.requiredDocuments;

const contract = (
  id: number,
  startsOn: string,
  extra: Partial<{
    kind: ContractKind;
    endsOn: string | null;
    probationEndsOn: string | null;
    cancelledAt: string | null;
  }> = {},
) => ({
  id,
  kind: ContractKind.CONTRACT,
  startsOn,
  endsOn: null,
  probationEndsOn: null,
  cancelledAt: null,
  ...extra,
});

const doc = (id: number, kind: EmployeeDocKind, uploadedAt = '2026-01-01') => ({
  id,
  kind,
  uploadedAt,
  cancelledAt: null as string | null,
});

describe('profile engine', () => {
  it('counts calendar days, negative when past', () => {
    expect(daysUntil('2026-12-08', '2027-02-28')).toBe(82);
    expect(daysUntil('2026-12-08', '2026-12-08')).toBe(0);
    expect(daysUntil('2026-12-08', '2026-12-01')).toBe(-7);
  });

  it('writes tenure in Albanian', () => {
    expect(tenureText('2024-03-01', '2026-12-08')).toBe('2 vjet e 9 muaj');
    expect(tenureText('2025-12-08', '2026-12-08')).toBe('1 vit');
    expect(tenureText('2026-07-08', '2026-12-08')).toBe('5 muaj');
    expect(tenureText('2026-12-01', '2026-12-08')).toBe('më pak se një muaj');
    // A month is whole only on its day.
    expect(tenureText('2026-11-09', '2026-12-08')).toBe('më pak se një muaj');
  });

  it('takes the latest live contract, never an annex', () => {
    const rows = [
      contract(1, '2024-03-01'),
      contract(2, '2025-03-01'),
      contract(3, '2026-03-01', { cancelledAt: '2026-03-02' }),
      contract(4, '2026-06-01', { kind: ContractKind.ANNEX }),
    ];
    expect(currentContract(rows)?.id).toBe(2);
    expect(firstStart(rows)).toBe('2024-03-01');
    expect(currentContract([])).toBeNull();
  });

  it('lists required papers with annexes after the contract', () => {
    const list = documentChecklist(
      [doc(1, K.KONTRATE), doc(2, K.ANEKS), doc(3, K.DIPLOME)],
      REQUIRED,
    );
    expect(list.rows.map((r) => r.kind)).toEqual([
      K.KONTRATE,
      K.ANEKS,
      K.LETERNJOFTIM,
      K.DIPLOME,
      K.DEKLARATE_PRIMARE,
    ]);
    expect([list.done, list.total, list.missing]).toEqual([2, 4, 2]);
  });

  it('ignores cancelled documents', () => {
    const cancelled = { ...doc(1, K.KONTRATE), cancelledAt: '2026-02-01' };
    const list = documentChecklist([cancelled], REQUIRED);
    expect(list.done).toBe(0);
  });

  it('raises a contract ending within 60 days, then missing papers', () => {
    const contracts = [
      contract(1, '2025-03-01', {
        endsOn: '2027-02-28',
        probationEndsOn: '2025-06-01',
      }),
    ];
    const checklist = documentChecklist([doc(1, K.KONTRATE)], REQUIRED);
    const items = attention(
      { contracts, checklist, required: REQUIRED },
      '2026-12-30',
    );
    expect(items.map((i) => i.kind)).toEqual([
      'contract_ends',
      'document_missing',
      'document_missing',
      'document_missing',
    ]);
    expect(items[0]).toMatchObject({ days: 60, tab: 'punesimi' });
  });

  it('stays quiet when the end is far and every paper is there', () => {
    const contracts = [contract(1, '2025-03-01', { endsOn: '2027-02-28' })];
    const checklist = documentChecklist(
      REQUIRED.map((kind, i) => doc(i, kind)),
      REQUIRED,
    );
    expect(
      attention({ contracts, checklist, required: REQUIRED }, '2026-12-08'),
    ).toEqual([]);
  });

  it('says a contract ended, and a probation about to end', () => {
    const contracts = [
      contract(1, '2026-11-01', {
        endsOn: '2026-12-01',
        probationEndsOn: '2026-12-15',
      }),
    ];
    const checklist = documentChecklist(
      REQUIRED.map((kind, i) => doc(i, kind)),
      REQUIRED,
    );
    const items = attention(
      { contracts, checklist, required: REQUIRED },
      '2026-12-08',
    );
    expect(items.map((i) => [i.kind, i.days])).toEqual([
      ['contract_ended', -7],
      ['probation_ends', 7],
    ]);
  });
});

describe('profile access (spec 9)', () => {
  const user = (
    stockRole: StockRole,
    extra: { customsFinance?: boolean; employeeId?: number | null } = {},
  ) => ({
    id: 1,
    stockRole,
    customsFinance: false,
    employeeId: null,
    ...extra,
  });

  it('maps logins to viewers', () => {
    expect(viewerOf(user(StockRole.ADMIN, { employeeId: 5 }), 5)).toBe('owner');
    expect(viewerOf(user(StockRole.VIEWER, { employeeId: 5 }), 5)).toBe('self');
    expect(
      viewerOf(
        user(StockRole.VIEWER, { customsFinance: true, employeeId: 5 }),
        5,
      ),
    ).toBe('self');
    expect(viewerOf(user(StockRole.VIEWER, { customsFinance: true }), 5)).toBe(
      'finance',
    );
    expect(viewerOf(user(StockRole.MANAGER), 5)).toBe('colleague');
    expect(viewerOf(user(StockRole.REQUESTER, { employeeId: 6 }), 5)).toBe(
      'colleague',
    );
  });

  it('gives owners everything', () => {
    const can = profileCan('owner');
    expect(can.tabs).toEqual([...PROFILE_TABS]);
    expect(can.editPersonal && can.editContract && can.seeAudit).toBe(true);
    expect(can.seeLeave && can.decideLeave).toBe(true);
    expect(can.askLeave).toBe(false);
    expect(can.documentKinds).toEqual(Object.values(EmployeeDocKind));
    expect(can.seePay && can.editPay).toBe(true);
    expect(can.addCertificate && can.confirmCertificate).toBe(true);
  });

  it('lets the employee see all and change only contacts', () => {
    const can = profileCan('self');
    expect(can.tabs).toEqual([...PROFILE_TABS]);
    expect(can.editOwnContacts).toBe(true);
    expect(can.uploadDocuments).toBe(true);
    expect(
      can.editPersonal || can.editContract || can.editHeader || can.seeAudit,
    ).toBe(false);
    // Pushimet: sees and asks, never decides.
    expect(can.seeLeave && can.askLeave).toBe(true);
    expect(can.decideLeave).toBe(false);
    // D-2: sees the own pay; adds certificates, never confirms them.
    expect(can.seePay && can.addCertificate).toBe(true);
    expect(can.editPay || can.confirmCertificate).toBe(false);
  });

  it('shows finance the contract and pay papers, nothing personal', () => {
    const can = profileCan('finance');
    expect(can.tabs).toEqual([
      'permbledhje',
      'punesimi',
      'pushimet',
      'paga',
      'dokumentet',
    ]);
    expect(can.seeContract).toBe(true);
    expect(can.seePay).toBe(true);
    expect(can.editPay || can.addCertificate).toBe(false);
    expect(can.seeLeave).toBe(true);
    expect(can.decideLeave || can.askLeave).toBe(false);
    expect(can.seePersonal || can.overviewPersonal).toBe(false);
    expect(can.documentKinds).toEqual(PAY_DOCUMENT_KINDS);
    expect(can.documentKinds).not.toContain(K.RAPORT_MJEKU);
    expect(can.uploadDocuments).toBe(false);
  });

  it('shows a colleague only Punësimi, without the contract', () => {
    const can = profileCan('colleague');
    expect(can.tabs).toEqual(['punesimi']);
    expect(can.seeContract || can.seePersonal).toBe(false);
    expect(can.seeLeave || can.decideLeave || can.askLeave).toBe(false);
    expect(can.seePay || can.editPay || can.addCertificate).toBe(false);
    expect(can.documentKinds).toEqual([]);
  });
});

describe('profile crypto (rule A-9)', () => {
  const key = randomBytes(32);

  it('round-trips and never stores the plain value', () => {
    const stored = encryptText('1234567890', key);
    expect(stored.startsWith('v1:')).toBe(true);
    expect(stored).not.toContain('1234567890');
    expect(decryptText(stored, key)).toBe('1234567890');
    expect(encryptText('1234567890', key)).not.toBe(stored);
  });

  it('refuses a wrong key', () => {
    const stored = encryptText('1234567890', key);
    expect(() => decryptText(stored, randomBytes(32))).toThrow();
  });

  it('keeps the last 4 digits', () => {
    expect(last4('12 3456 7890')).toBe('7890');
  });
});

describe('no diagnosis anywhere (spec 2, test 9)', () => {
  it('has no diagnosis or illness field in the schema', () => {
    const dir = join(__dirname, '../../../prisma/schema');
    const text = readdirSync(dir)
      .filter((f) => f.endsWith('.prisma'))
      .map((f) => readFileSync(join(dir, f), 'utf8'))
      .join('\n')
      .toLowerCase();
    for (const word of [
      'diagnos',
      'diagnoz',
      'semundj',
      'sëmundj',
      'illness',
    ]) {
      expect(text).not.toContain(word);
    }
  });
});
