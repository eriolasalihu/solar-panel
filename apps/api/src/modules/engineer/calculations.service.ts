import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChecklistState, Prisma, ProjectStage } from '@prisma/client';
import { CALCULATION_ITEM_LABEL } from '../../common/phases';
import { PrismaService } from '../../database/prisma.service';
import { logActivity } from '../projects/projects.service';
import { StockRequestsService } from '../stock/stock-requests.service';
import { CreateCalculationDto } from './dto/calculation.dto';
import { calculationItem } from './engineer-phases';
import {
  EngineerStockService,
  isSet,
  toMaterialRequest,
} from './engineer-stock.service';
import { decimalText, wholeUp } from './engineer.format';
import { buildOfferPdf, offerFileName } from './offer-pdf';
import {
  calculateSystem,
  PANELS_PER_MOUNTING_SET,
  SolarCalcInput,
  SolarCalcResult,
} from './solar-calc';

const LIST_LIMIT = 20;

type CalculationRow = Prisma.SolarCalculationGetPayload<object>;

/** The saved calculation as the API returns it. */
const toCalculation = (c: CalculationRow) => ({
  id: c.id,
  createdAt: c.createdAt,
  projectId: c.projectId,
  clientName: c.clientName,
  city: c.city,
  roofType: c.roofType,
  input: c.input as unknown as SolarCalcInput,
  result: c.result as unknown as SolarCalcResult,
});

// "Kalkulo": the server recomputes every calculation with its own port of
// the 13 formulas (solar-calc.ts), the live catalog and the settings, and
// keeps it. Saving one for a project ticks "Kalkulimi i sistemit" (DESIGN
// becomes OFFER). From a saved calculation: the offer PDF and the material
// reservation.
@Injectable()
export class CalculationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engineerStock: EngineerStockService,
    private readonly requests: StockRequestsService,
  ) {}

  async create(dto: CreateCalculationDto, userId: number) {
    const projectId = dto.projectId ?? null;
    if (projectId !== null) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!project) {
        throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
      }
    }
    const settings = await this.engineerStock.settingsData();
    const catalog = await this.engineerStock.catalog(settings);
    const input: SolarCalcInput = {
      annualKwh: dto.input.annualKwh,
      cityYield: dto.input.cityYield,
      roofAreaM2: dto.input.roofAreaM2,
      distanceM: dto.input.distanceM,
      panelId: dto.input.panelId ?? null,
      inverterId: dto.input.inverterId ?? null,
    };
    const result = calculateSystem(input, settings.params, catalog);
    if (!result) {
      throw new BadRequestException(
        'Nuk ka asnjë panel me fuqi (W) në stok. Shtoni një te Stoku.',
      );
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      const created = await tx.solarCalculation.create({
        data: {
          projectId,
          clientName: dto.clientName.trim(),
          city: dto.city.trim(),
          roofType: dto.roofType,
          input: input as unknown as Prisma.InputJsonObject,
          result: result as unknown as Prisma.InputJsonObject,
          createdById: userId,
        },
      });
      if (projectId !== null) {
        await this.applyToProject(tx, projectId, result, userId);
      }
      return created;
    });
    return toCalculation(saved);
  }

  /**
   * The project takes the designed system (size, panels, inverter) and its
   * "Kalkulimi i sistemit" line is ticked (added first if it was removed).
   */
  private async applyToProject(
    tx: Prisma.TransactionClient,
    projectId: number,
    result: SolarCalcResult,
    userId: number,
  ) {
    const items = await tx.projectChecklistItem.findMany({
      where: { projectId, stage: ProjectStage.OFFER },
    });
    const calc = calculationItem(items);
    const done = {
      state: ChecklistState.DONE,
      doneAt: new Date(),
      doneById: userId,
    };
    if (!calc) {
      const first = Math.min(0, ...items.map((i) => i.position));
      await tx.projectChecklistItem.create({
        data: {
          projectId,
          stage: ProjectStage.OFFER,
          label: CALCULATION_ITEM_LABEL,
          position: first - 1,
          ...done,
        },
      });
    } else if (calc.state !== ChecklistState.DONE) {
      await tx.projectChecklistItem.update({
        where: { id: calc.id },
        data: done,
      });
    }
    await tx.project.update({
      where: { id: projectId },
      data: {
        capacityKw: new Prisma.Decimal(result.realKwp.toFixed(2)),
        panels: `${result.panelCount} × ${result.panel.watts} W`,
        ...(result.inverter && {
          inverter: `${decimalText(result.inverter.kw)} kW`,
        }),
      },
    });
    await logActivity(
      tx,
      projectId,
      userId,
      `U ruajt kalkulimi: ${decimalText(result.realKwp)} kWp`,
    );
  }

  /** The latest 20, newest first (of one project when asked). */
  async findAll(projectId?: number) {
    const rows = await this.prisma.solarCalculation.findMany({
      where: { projectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LIST_LIMIT,
    });
    return rows.map(toCalculation);
  }

  private async findRow(id: number) {
    const row = await this.prisma.solarCalculation.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('Kalkulimi nuk u gjet');
    return toCalculation(row);
  }

  async offerPdf(id: number) {
    const calc = await this.findRow(id);
    return { buffer: await buildOfferPdf(calc), filename: offerFileName(calc) };
  }

  /**
   * Stock requests for everything the system needs: the panels, one
   * inverter, the cable (m, rounded up) and the mounting (sets of 4 panels
   * when sold as sets, else one per panel).
   */
  async reserve(id: number, userId: number) {
    const calc = await this.findRow(id);
    if (calc.projectId === null) {
      throw new BadRequestException('Lidhe kalkulimin me një projekt.');
    }
    const r = calc.result;
    const { cable, mounting } = await this.engineerStock.catalog();
    const lines = [
      { productId: r.panel.id, quantity: r.panelCount },
      r.inverter && { productId: r.inverter.id, quantity: 1 },
      cable && { productId: cable.id, quantity: wholeUp(r.cableM) },
      mounting && {
        productId: mounting.id,
        quantity: isSet(mounting.unit)
          ? Math.ceil(r.panelCount / PANELS_PER_MOUNTING_SET)
          : r.panelCount,
      },
    ].filter(
      (l): l is { productId: number; quantity: number } =>
        Boolean(l) && l!.quantity > 0,
    );
    const created = await this.requests.createMany(
      lines.map((l) => ({
        ...l,
        projectId: calc.projectId,
        note: `Nga kalkulimi ${decimalText(r.realKwp)} kWp`,
      })),
      userId,
    );
    return created.map(toMaterialRequest);
  }
}
