import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { DEFAULT_BANK_HEADERS } from './imports/bank-excel';
import { DEFAULT_KARTELA_HEADERS } from './imports/kartela';
import { DEFAULT_LOAN_HEADERS } from './imports/loan-plan';

/** Spec section 11. A key missing from FinanceSetting uses its default. */
export const FINANCE_SETTING_DEFAULTS = {
  vat_bp: 1800,
  tolerance_bp: 200,
  tolerance_min_cents: 5000,
  bank_stale_days: 7,
  safety_cents: 3_000_000,
  salary_pay_day: 10,
  tax_pay_day: 15,
  vat_pay_day: 20,
  monthly_salaries_cents: null as number | null,
  monthly_taxes_cents: null as number | null,
  /** Bank fees and overdraft interest per month; empty = last month's bank lines. */
  monthly_fees_cents: null as number | null,
  contract_reminder_days: 30,
  contested_notify: 'admins',
  besi_sees_prices: false,
  financing_warning_points: 15,
  bank_excel_headers: DEFAULT_BANK_HEADERS as Record<string, readonly string[]>,
  loan_excel_headers: DEFAULT_LOAN_HEADERS as Record<string, readonly string[]>,
  kartela_excel_headers: DEFAULT_KARTELA_HEADERS as Record<
    string,
    readonly string[]
  >,
  /** Pro-Data account codes (prefixes) whose lines stay plain lines. */
  bank_plain_accounts: [] as string[],
};

export type FinanceSettings = typeof FINANCE_SETTING_DEFAULTS;
export type FinanceSettingKey = keyof FinanceSettings;

@Injectable()
export class FinanceSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async all(): Promise<FinanceSettings> {
    const rows = await this.prisma.financeSetting.findMany();
    const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return { ...FINANCE_SETTING_DEFAULTS, ...stored } as FinanceSettings;
  }

  async get<K extends FinanceSettingKey>(key: K): Promise<FinanceSettings[K]> {
    const row = await this.prisma.financeSetting.findUnique({ where: { key } });
    return (row?.value ?? FINANCE_SETTING_DEFAULTS[key]) as FinanceSettings[K];
  }

  async set<K extends FinanceSettingKey>(
    key: K,
    value: FinanceSettings[K],
    actorId: number,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const json = value as unknown as Prisma.InputJsonValue;
    await tx.financeSetting.upsert({
      where: { key },
      create: { key, value: json, updatedById: actorId },
      update: { value: json, updatedById: actorId },
    });
  }
}
