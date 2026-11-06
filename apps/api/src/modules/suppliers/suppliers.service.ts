import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ProductImagesService } from '../stock/product-images.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';

@Injectable()
export class SuppliersService {
  // NestJS gives us the shared database client automatically ("dependency injection")
  constructor(
    private prisma: PrismaService,
    private images: ProductImagesService,
  ) {}

  // CREATE
  // SQL: INSERT INTO "Supplier" (name, email, ...) VALUES (...) RETURNING *;
  create(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: dto });
  }

  // READ all
  // SQL: SELECT * FROM "Supplier" ORDER BY "name" ASC;
  findAll() {
    return this.prisma.supplier.findMany({ orderBy: { name: 'asc' } });
  }

  // READ one (plus every product it sells, as main supplier or not)
  async findOne(id: number) {
    const supplier = await this.findWithProducts(id);
    const { productLinks, ...rest } = supplier;
    // The photo as a signed link, like every other product response.
    return {
      ...rest,
      products: productLinks.map((l) => this.images.view(l.product)),
    };
  }

  private async findWithProducts(id: number) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        productLinks: {
          include: { product: true },
          orderBy: { product: { name: 'asc' } },
        },
      },
    });
    if (!supplier) {
      throw new NotFoundException(`Furnitori ${id} nuk u gjet`); // -> HTTP 404
    }
    return supplier;
  }

  // UPDATE
  // SQL: UPDATE "Supplier" SET phone = $1, ... WHERE id = $2 RETURNING *;
  async update(id: number, dto: UpdateSupplierDto) {
    await this.findWithProducts(id); // throws 404 if it doesn't exist
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  // DELETE
  // SQL: DELETE FROM "Supplier" WHERE id = $1 RETURNING *;
  async remove(id: number) {
    const supplier = await this.findWithProducts(id);
    // The database won't delete a supplier that still has products; say why
    // instead of failing with a 500.
    // Listed on a product, or still some product's main supplier (rows
    // made outside the services may lack the list line).
    const count = Math.max(
      supplier.productLinks.length,
      await this.prisma.product.count({ where: { supplierId: id } }),
    );
    if (count > 0) {
      throw new ConflictException(
        `Ky furnitor ka ${count === 1 ? '1 produkt' : `${count} produkte`} në katalog. Hiqeni nga produktet më parë.`,
      );
    }
    return this.prisma.supplier.delete({ where: { id } });
  }
}
