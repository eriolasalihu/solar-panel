import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DamageLocation,
  DamageStatus,
  ShipmentStatus,
  StockMovementType,
  StockUnit,
} from '@prisma/client';
import {
  endOfISOWeek,
  format,
  getISOWeek,
  parseISO,
  startOfISOWeek,
} from 'date-fns';
import { sq } from 'date-fns/locale';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildStockWeekPdf,
  type StockWeekPdfData,
  type StockWeekRow,
} from './stock-week-pdf';
import { DAY, DAY_MESSAGE, qty, StockStatus, toDay } from './stock.utils';
import { StockService } from './stock.service';

const LOCATION: Record<DamageLocation, string> = {
  ARRIVAL: 'në pranim',
  WAREHOUSE: 'në depo',
  TRANSPORT: 'gjatë transportit',
  SITE: 'në objekt',
};

const DAMAGE_STATUS: Record<
  DamageStatus,
  { label: string; tone: 'ok' | 'warn' | 'bad' | 'mute' }
> = {
  REPORTED: { label: 'Pret vendimin', tone: 'warn' },
  REPAIRED: { label: 'U riparua', tone: 'ok' },
  RETURNED: { label: 'Te furnitori', tone: 'mute' },
  WRITTEN_OFF: { label: 'Humbje', tone: 'bad' },
};

/** Adds up a product's movements in the week, with where they went/came from. */
const byProduct = (
  rows: {
    quantity: number;
    product: { id: number; name: string; unit: StockUnit };
    where: string | null;
  }[],
) => {
  const map = new Map<
    number,
    {
      name: string;
      unit: StockUnit;
      quantity: number;
      times: number;
      where: string[];
    }
  >();
  for (const r of rows) {
    const row = map.get(r.product.id) ?? {
      name: r.product.name,
      unit: r.product.unit,
      quantity: 0,
      times: 0,
      where: [],
    };
    row.quantity += Math.abs(r.quantity);
    row.times += 1;
    if (r.where && !row.where.includes(r.where)) row.where.push(r.where);
    map.set(r.product.id, row);
  }
  return [...map.values()].sort(
    (a, b) => b.times - a.times || a.name.localeCompare(b.name, 'sq'),
  );
};

// The stock manager's weekly report as a PDF: the same week and the same
// sections as his "Raporti javor" page.
@Injectable()
export class StockWeekReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
  ) {}

  /** `date`: any day of the week ('yyyy-MM-dd'); this week by default. */
  async pdf(date?: string) {
    if (date !== undefined && date !== '' && !DAY.test(date)) {
      throw new BadRequestException(DAY_MESSAGE);
    }
    const anchor = date ? parseISO(date) : new Date();
    const start = startOfISOWeek(anchor);
    const end = endOfISOWeek(anchor);
    const from = format(start, 'yyyy-MM-dd');
    const to = format(end, 'yyyy-MM-dd');
    const weekNo = getISOWeek(start);
    const label = `Java ${weekNo}, ${format(start, 'd')}–${format(end, 'd MMMM yyyy', { locale: sq }).toLowerCase()}`;

    const [movements, damages, products, shipments, requests] =
      await Promise.all([
        this.prisma.stockMovement.findMany({
          where: { occurredAt: { gte: toDay(from), lte: toDay(to) } },
          select: {
            type: true,
            quantity: true,
            product: { select: { id: true, name: true, unit: true } },
            project: { select: { title: true } },
            shipment: { select: { name: true } },
          },
        }),
        this.prisma.damageReport.findMany({
          where: { createdAt: { gte: start, lte: end } },
          orderBy: { createdAt: 'asc' },
          select: {
            quantity: true,
            location: true,
            status: true,
            createdAt: true,
            product: { select: { name: true, unit: true } },
            project: { select: { title: true } },
          },
        }),
        this.stock.stockProducts(),
        this.prisma.shipment.findMany({
          where: { status: ShipmentStatus.IN_TRANSIT },
          orderBy: { expectedAt: 'asc' },
          select: {
            name: true,
            expectedAt: true,
            lines: {
              select: {
                quantity: true,
                product: { select: { name: true, unit: true } },
              },
            },
          },
        }),
        this.prisma.stockRequest.groupBy({
          by: ['status'],
          where: { createdAt: { gte: start, lte: end } },
          _count: { _all: true },
        }),
      ]);

    const used = byProduct(
      movements
        .filter((m) => m.type === StockMovementType.OUT)
        .map((m) => ({ ...m, where: m.project?.title ?? null })),
    );
    const received = byProduct(
      movements
        .filter((m) => m.type === StockMovementType.IN)
        .map((m) => ({ ...m, where: m.shipment?.name ?? null })),
    );
    const short = products
      .filter((p) => p.status !== StockStatus.OK)
      .sort(
        (a, b) =>
          Number(b.status === StockStatus.OUT) -
          Number(a.status === StockStatus.OUT),
      );
    const requestsTotal = requests.reduce((n, r) => n + r._count._all, 0);
    const waitingDecision = await this.prisma.damageReport.count({
      where: { status: DamageStatus.REPORTED },
    });

    const row = (r: StockWeekRow) => r;
    const data: StockWeekPdfData = {
      weekLabel: label,
      generatedAt: format(new Date(), 'dd.MM.yyyy HH:mm'),
      tiles: [
        {
          label: 'Dolën nga depoja',
          value: String(used.length),
          note: `produkte · ${used.reduce((n, u) => n + u.times, 0)} dalje`,
          tone: 'mute',
        },
        {
          label: 'Hynë në depo',
          value: String(received.length),
          note: 'produkte',
          tone: 'mute',
        },
        {
          label: 'Të dëmtuara',
          value: String(damages.length),
          note: `${waitingDecision} presin vendim`,
          tone: damages.length > 0 ? 'warn' : 'mute',
        },
        {
          label: 'Mungojnë tani',
          value: String(short.length),
          note: `${requestsTotal} kërkesa këtë javë`,
          tone: short.length > 0 ? 'bad' : 'mute',
        },
      ],
      sections: [
        {
          title: 'Çka u harxhua',
          empty: 'Asgjë nuk doli nga depoja këtë javë.',
          rows: used.map((u) =>
            row({
              text: u.name,
              detail: u.where.length ? u.where.join(', ') : `${u.times} dalje`,
              right: qty(u.quantity, u.unit),
            }),
          ),
        },
        {
          title: 'Çka hyri në depo',
          empty: 'Asgjë nuk hyri në depo këtë javë.',
          rows: received.map((r) =>
            row({
              text: r.name,
              detail: r.where.length ? r.where.join(', ') : `${r.times} hyrje`,
              right: `+${qty(r.quantity, r.unit)}`,
              tone: 'ok',
            }),
          ),
        },
        {
          title: 'Çka u dëmtua',
          empty: 'Asgjë nuk u dëmtua këtë javë.',
          rows: damages.map((d) =>
            row({
              text: `${qty(d.quantity, d.product.unit)} ${d.product.name}`,
              detail: [
                LOCATION[d.location],
                d.project?.title,
                format(d.createdAt, 'dd.MM.yyyy'),
              ]
                .filter(Boolean)
                .join(' · '),
              right: DAMAGE_STATUS[d.status].label,
              tone: DAMAGE_STATUS[d.status].tone,
            }),
          ),
        },
        {
          title: 'Mungesat',
          empty: 'Asgjë nuk mungon në depo.',
          rows: short.map((p) =>
            row({
              text: p.name,
              detail: `${qty(p.free, p.unit)} në depo · minimumi ${qty(p.minQuantity, p.unit)}`,
              right: p.status === StockStatus.OUT ? 'Mbaroi' : 'Nën minimum',
              tone: p.status === StockStatus.OUT ? 'bad' : 'warn',
            }),
          ),
        },
        {
          title: 'Malli që vjen',
          empty: 'Asnjë dërgesë në rrugë.',
          rows: shipments.map((s) =>
            row({
              text: s.name,
              detail:
                s.lines
                  .map(
                    (l) =>
                      `${qty(l.quantity, l.product.unit)} ${l.product.name}`,
                  )
                  .join(', ') || null,
              right: `pritet ${format(s.expectedAt, 'dd.MM.yyyy')}`,
            }),
          ),
        },
      ],
    };

    return {
      buffer: await buildStockWeekPdf(data),
      filename: `stoku-java-${weekNo}-${format(start, 'yyyy')}.pdf`,
    };
  }
}
