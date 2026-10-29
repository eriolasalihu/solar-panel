import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/warehouse.dto';

const include = {
  _count: { select: { products: true } },
} satisfies Prisma.WarehouseInclude;

type WarehouseRow = Prisma.WarehouseGetPayload<{ include: typeof include }>;

const toResponse = (w: WarehouseRow) => ({
  id: w.id,
  name: w.name,
  notes: w.notes,
  productCount: w._count.products,
});

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const warehouses = await this.prisma.warehouse.findMany({
      orderBy: { name: 'asc' },
      include,
    });
    return warehouses.map(toResponse);
  }

  async create(dto: CreateWarehouseDto) {
    const name = dto.name.trim();
    await this.assertNameFree(name);
    return toResponse(
      await this.prisma.warehouse.create({
        data: { name, notes: trimToNull(dto.notes) ?? null },
        include,
      }),
    );
  }

  async update(id: number, dto: UpdateWarehouseDto) {
    await this.get(id);
    const name = dto.name?.trim();
    if (name) await this.assertNameFree(name, id);
    return toResponse(
      await this.prisma.warehouse.update({
        where: { id },
        data: { ...(name && { name }), notes: trimToNull(dto.notes) },
        include,
      }),
    );
  }

  async remove(id: number) {
    const warehouse = await this.get(id);
    if (warehouse._count.products > 0) {
      throw new ConflictException('Depoja ka produkte');
    }
    return toResponse(
      await this.prisma.warehouse.delete({ where: { id }, include }),
    );
  }

  private async get(id: number) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include,
    });
    if (!warehouse) throw new NotFoundException('Depoja nuk u gjet');
    return warehouse;
  }

  // "depo a" and "Depo A" would look like the same place in the app.
  private async assertNameFree(name: string, exceptId?: number) {
    const taken = await this.prisma.warehouse.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId !== undefined && { NOT: { id: exceptId } }),
      },
    });
    if (taken) {
      throw new ConflictException(
        `Ekziston tashmë një depo me emrin "${taken.name}"`,
      );
    }
  }
}
