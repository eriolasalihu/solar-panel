import {
  checkLine,
  checkLoanPlan,
  checkPlan,
  dataUntil,
  forecastResult,
  fromCents,
  invoiceStatus,
  invoicingBehindWork,
  isStale,
  matchLoanLine,
  materialCost,
  netFromGross,
  overdraft,
  share,
  signalMakesReady,
  supplierLedger,
  toCents,
} from './index';

const T = { toleranceBp: 200, toleranceMinCents: 5000 };

describe('Financa engine · rules', () => {
  describe('money conversions', () => {
    it.each([
      ['592400.00', 59240000],
      ['0.1', 10],
      ['-12.05', -1205],
      ['7', 700],
    ])('toCents(%s)', (text, cents) => expect(toCents(text)).toBe(cents));

    it('fromCents round-trips', () => {
      for (const c of [0, 1, 99, 100, 59240000, -1205])
        expect(toCents(fromCents(c))).toBe(c);
    });

    it('net from gross rounds to the nearest cent', () => {
      expect(netFromGross(31328000, 1800)).toBe(26549153);
      expect(share(75520000, 1500)).toBe(11328000);
    });
  });

  describe('payment plan (13.2)', () => {
    const contract = {
      grossCents: 1_180_000,
      vatBp: 1800,
      annexNetChangesCents: [] as number[],
    };

    it('accepts shares of 100% that add up to the contract', () => {
      const plan = [
        { shareBp: 1500, amountGrossCents: 177_000 },
        { shareBp: 4500, amountGrossCents: 531_000 },
        { shareBp: 4000, amountGrossCents: 472_000 },
      ];
      expect(checkPlan(contract, plan).ok).toBe(true);
    });

    it('refuses shares that are not 100%', () => {
      const plan = [
        { shareBp: 1500, amountGrossCents: 177_000 },
        { shareBp: 4000, amountGrossCents: 1_003_000 },
      ];
      expect(checkPlan(contract, plan).problems).toEqual(['shares_not_100']);
    });

    it('refuses amounts that do not add up to the contract', () => {
      const plan = [
        { shareBp: 5000, amountGrossCents: 590_000 },
        { shareBp: 5000, amountGrossCents: 580_000 },
      ];
      expect(checkPlan(contract, plan).problems).toEqual([
        'amounts_not_contract',
      ]);
    });

    it('counts an annex këst in the amounts, not the shares', () => {
      const withAnnex = { ...contract, annexNetChangesCents: [100_000] };
      const plan = [
        { shareBp: 5000, amountGrossCents: 590_000 },
        { shareBp: 5000, amountGrossCents: 590_000 },
        { shareBp: null, amountGrossCents: 118_000 },
      ];
      expect(checkPlan(withAnnex, plan).ok).toBe(true);
    });
  });

  describe('signals (13.2)', () => {
    it('signing moves a signing këst', () => {
      expect(
        signalMakesReady(
          { signal: 'signing', phaseRef: null, workflow: 'planifikuar' },
          { kind: 'signed' },
        ),
      ).toBe(true);
    });
    it('a phase moves only the këst linked to it', () => {
      const k = {
        signal: 'phase' as const,
        phaseRef: 'F7',
        workflow: 'planifikuar' as const,
      };
      expect(signalMakesReady(k, { kind: 'phase_done', phaseRef: 'F7' })).toBe(
        true,
      );
      expect(signalMakesReady(k, { kind: 'phase_done', phaseRef: 'F6' })).toBe(
        false,
      );
      expect(signalMakesReady(k, { kind: 'signed' })).toBe(false);
    });
    it('manual moves any planned këst', () => {
      expect(
        signalMakesReady(
          { signal: 'phase', phaseRef: 'F7', workflow: 'planifikuar' },
          { kind: 'manual' },
        ),
      ).toBe(true);
    });
    it('a këst already past planned does not move back', () => {
      expect(
        signalMakesReady(
          { signal: 'signing', phaseRef: null, workflow: 'per_faturim' },
          { kind: 'signed' },
        ),
      ).toBe(false);
    });
  });

  describe('invoice status', () => {
    const base = {
      grossCents: 10_000,
      creditNotesCents: 0,
      receivedCents: 0,
      cancelled: false,
    };
    it.each([
      [{}, 'e_hapur'],
      [{ receivedCents: 4_000 }, 'pjeserisht'],
      [{ receivedCents: 10_000 }, 'e_paguar'],
      [{ creditNotesCents: 3_000, receivedCents: 7_000 }, 'e_paguar'],
      [{ creditNotesCents: 10_000 }, 'e_anuluar'],
      [{ cancelled: true }, 'e_anuluar'],
    ])('%o → %s', (over, status) =>
      expect(invoiceStatus({ ...base, ...over })).toBe(status),
    );
  });

  describe('bill check tolerance: both thresholds (13.4)', () => {
    const line = (unitPriceCents: number, qty: number, last: number) => ({
      qty,
      unitPriceCents,
      references: { lastPrice: { ref: 'x', unitPriceCents: last } },
    });

    it('above 2% but not above €50 is ok', () => {
      // 10 × €1.00 vs €0.90: +11%, +€1
      expect(checkLine(line(100, 10, 90), T).result).toBe('ok');
    });
    it('above €50 but not above 2% is ok', () => {
      // 100,000 × €1.01 vs €1.00: +1%, +€1,000
      expect(checkLine(line(101, 100_000, 100), T).result).toBe('ok');
    });
    it('above both is over tolerance', () => {
      expect(checkLine(line(110, 1_000, 100), T).result).toBe('over_tolerance');
    });
    it('a cheaper bill is never contested', () => {
      expect(checkLine(line(50, 10_000, 100), T).result).toBe('ok');
    });
    it('no reference: no check', () => {
      const r = checkLine(
        { qty: 1, unitPriceCents: 999_999, references: {} },
        T,
      );
      expect(r.checked).toBe(false);
      expect(r.checks).toEqual([
        { comparedWith: 'none', ref: null, expected: null, found: null },
      ]);
      expect(r.result).toBe('ok');
    });
    it('an agreed price wins over the last price', () => {
      const r = checkLine(
        {
          qty: 1_000,
          unitPriceCents: 110,
          references: {
            agreed: { source: 'proforma', ref: 'PF-1', unitPriceCents: 110 },
            lastPrice: { ref: 'old', unitPriceCents: 90 },
          },
        },
        T,
      );
      expect(r.result).toBe('ok');
      expect(r.checks.map((c) => c.comparedWith)).toEqual(['proforma']);
    });
  });

  describe('ledger', () => {
    it('contested bills are skipped by the payments', () => {
      const ledger = supplierLedger(
        [
          {
            id: 'a',
            issuedOn: '2026-01-01',
            grossCents: 1_000,
            status: 'kontestuar',
          },
          {
            id: 'b',
            issuedOn: '2026-02-01',
            grossCents: 1_000,
            status: 'ne_rregull',
          },
        ],
        [],
        [{ paidOn: '2026-03-01', amountCents: 1_000 }],
      );
      const marks = ledger
        .filter((l) => l.kind === 'bill')
        .map((l) => (l.kind === 'bill' ? l.covered.kind : null));
      expect(marks).toEqual(['contested', 'full']);
    });
    it('cancelled bills do not count', () => {
      const ledger = supplierLedger(
        [
          {
            id: 'a',
            issuedOn: '2026-01-01',
            grossCents: 1_000,
            status: 'e_anuluar',
          },
        ],
        [],
        [],
      );
      expect(ledger).toEqual([]);
    });
  });

  describe('loan (13.6)', () => {
    const plan = [
      {
        no: 1,
        dueOn: '2026-01-15',
        paymentCents: 5_100,
        interestCents: 100,
        principalCents: 5_000,
        balanceCents: 5_000,
        paidOn: null,
      },
      {
        no: 2,
        dueOn: '2026-02-15',
        paymentCents: 5_050,
        interestCents: 50,
        principalCents: 5_000,
        balanceCents: 0,
        paidOn: null,
      },
    ];

    it('validates a correct plan', () => {
      expect(checkLoanPlan(10_000, 2, plan)).toEqual([]);
    });
    it('flags a row that does not add up, a wrong count and a non-zero end', () => {
      const bad = [{ ...plan[0], interestCents: 200, balanceCents: 4_000 }];
      expect(checkLoanPlan(10_000, 2, bad).map((p) => p.kind)).toEqual([
        'row_sum',
        'balance_step',
        'not_zero_at_end',
        'row_count',
      ]);
    });
    it('a bank line marks the right month paid', () => {
      expect(
        matchLoanLine(plan, { valueOn: '2026-02-17', amountCents: 5_000 })?.no,
      ).toBe(2);
      expect(
        matchLoanLine(plan, { valueOn: '2026-01-14', amountCents: 5_150 })?.no,
      ).toBe(1);
      expect(
        matchLoanLine(plan, { valueOn: '2026-03-30', amountCents: 5_050 }),
      ).toBeNull();
      expect(
        matchLoanLine(plan, { valueOn: '2026-01-15', amountCents: 5_300 }),
      ).toBeNull();
    });
  });

  describe('bank, overdraft and forecast results', () => {
    it('freshness', () => {
      const until = dataUntil([
        { valueOn: '2026-11-18', inCents: 1, outCents: 0 },
        { valueOn: '2026-11-20', inCents: 0, outCents: 1 },
      ]);
      expect(until).toBe('2026-11-20');
      expect(isStale(until, '2026-11-27', 7)).toBe(false);
      expect(isStale(until, '2026-11-28', 7)).toBe(true);
      expect(isStale(null, '2026-11-28', 7)).toBe(true);
    });
    it('overdraft used and free', () => {
      expect(overdraft(10_000, -3_000)).toEqual({
        limitCents: 10_000,
        usedCents: 3_000,
        freeCents: 7_000,
      });
      expect(overdraft(10_000, 500)).toEqual({
        limitCents: 10_000,
        usedCents: 0,
        freeCents: 10_000,
      });
    });
    it.each([
      [3_000, 'mjafton'],
      [2_999, 'ngushte'],
      [0, 'ngushte'],
      [-1, 'me_overdraft'],
      [-5_000, 'me_overdraft'],
      [-5_001, 'nuk_mjafton'],
    ])('balance %i → %s', (balance, result) =>
      expect(forecastResult(balance, 3_000, 5_000)).toBe(result),
    );
  });

  it('material cost and the invoicing warning', () => {
    expect(
      materialCost([
        { qty: 2.5, unitCostCents: 1_000 },
        { qty: 3, unitCostCents: 333 },
      ]),
    ).toBe(3_499);
    expect(invoicingBehindWork(78, 45_312_000, 75_520_000, 15)).toBe(true); // 78% vs 60%
    expect(invoicingBehindWork(70, 45_312_000, 75_520_000, 15)).toBe(false);
  });
});
