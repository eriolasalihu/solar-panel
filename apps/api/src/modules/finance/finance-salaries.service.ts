import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { employeeProfileEnabled } from '../employee-profile/employee-profile-flag';
import { trimToNull } from '../../common/normalize';
import { CreateSalaryPaymentDto, SetSalaryDto } from './dto/salary.dto';

const day = (date: Date) => date.toISOString().slice(0, 10);
/** "2026-11" → the first day of that month. */
const monthStart = (month: string) => new Date(`${month}-01T00:00:00Z`);
const cents = (n: number) => Math.round(n * 100) / 100;

// The salaries of the people in Company structure: what each earns a
// month, and for one month who was paid, how much and when. Financa and
// the admins only (FinanceAccessGuard).
@Injectable()
export class FinanceSalariesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One month: every person with their monthly salary and that month's
   * payment (null = not paid yet), then the payments of people who have
   * left since. Totals: what the month costs, what is paid, what is left.
   */
  async month(month: string) {
    const start = monthStart(month);
    const [employees, payments] = await Promise.all([
      this.prisma.employee.findMany({
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          role: true,
          department: true,
          salary: { select: { monthlyEur: true } },
        },
      }),
      this.prisma.salaryPayment.findMany({
        where: { month: start },
        orderBy: { id: 'asc' },
      }),
    ]);
    const paymentView = (p: (typeof payments)[number]) => ({
      id: p.id,
      amountEur: Number(p.amountEur),
      paidAt: day(p.paidAt),
      note: p.note,
    });
    const byEmployee = new Map(payments.map((p) => [p.employeeId, p]));
    const rows = employees.map((e) => {
      const payment = byEmployee.get(e.id);
      return {
        employee: {
          id: e.id,
          fullName: e.fullName,
          role: e.role,
          department: e.department,
        },
        monthlyEur: e.salary ? Number(e.salary.monthlyEur) : null,
        payment: payment ? paymentView(payment) : null,
      };
    });
    // Paid this month to someone no longer in Company structure.
    const former = payments
      .filter((p) => p.employeeId === null)
      .map((p) => ({ name: p.employeeName, payment: paymentView(p) }));

    const dueEur = cents(
      rows.reduce((total, r) => total + (r.monthlyEur ?? 0), 0),
    );
    const paidEur = cents(
      payments.reduce((total, p) => total + Number(p.amountEur), 0),
    );
    const unpaid = rows.filter((r) => r.monthlyEur !== null && !r.payment);
    return {
      month,
      rows,
      former,
      totals: {
        dueEur,
        paidEur,
        unpaidEur: cents(unpaid.reduce((t, r) => t + (r.monthlyEur ?? 0), 0)),
        unpaidCount: unpaid.length,
        withoutSalary: rows.filter((r) => r.monthlyEur === null).length,
      },
    };
  }

  /**
   * A person's monthly salary; null removes it. With the employee profile
   * on, the salary has a history there (Paga dhe bonuset) and this number
   * follows it, so it is not typed here (discovery Q-3).
   */
  async setSalary(employeeId: number, dto: SetSalaryDto) {
    if (employeeProfileEnabled()) {
      throw new ConflictException(
        'Paga ndryshohet te profili i punonjësit (Paga dhe bonuset), ku mbetet historiku.',
      );
    }
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    });
    if (!employee) throw new NotFoundException('Personi nuk u gjet');
    if (dto.monthlyEur === null || dto.monthlyEur === undefined) {
      await this.prisma.employeeSalary.deleteMany({ where: { employeeId } });
      return { employeeId, monthlyEur: null };
    }
    await this.prisma.employeeSalary.upsert({
      where: { employeeId },
      create: { employeeId, monthlyEur: dto.monthlyEur },
      update: { monthlyEur: dto.monthlyEur },
    });
    return { employeeId, monthlyEur: dto.monthlyEur };
  }

  /** A month's salary was paid: one per person and month. */
  async pay(dto: CreateSalaryPaymentDto, userId: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employeeId },
      select: { id: true, fullName: true },
    });
    if (!employee) throw new NotFoundException('Personi nuk u gjet');
    const month = monthStart(dto.month);
    const paid = await this.prisma.salaryPayment.findUnique({
      where: { employeeId_month: { employeeId: employee.id, month } },
      select: { id: true },
    });
    if (paid) {
      throw new ConflictException(
        `Rroga e ${employee.fullName} për këtë muaj është shënuar tashmë si e paguar.`,
      );
    }
    const payment = await this.prisma.salaryPayment.create({
      data: {
        employeeId: employee.id,
        employeeName: employee.fullName,
        month,
        amountEur: dto.amountEur,
        paidAt: new Date(`${dto.paidAt}T00:00:00Z`),
        note: trimToNull(dto.note) ?? null,
        createdById: userId,
      },
      select: { id: true },
    });
    return payment;
  }

  /** Written by mistake: the month is unpaid again. */
  async removePayment(id: number) {
    const payment = await this.prisma.salaryPayment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!payment) throw new NotFoundException('Pagesa nuk u gjet');
    await this.prisma.salaryPayment.delete({ where: { id } });
    return { id };
  }
}
