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

  // READ one (plus the products this supplier makes)
  // SQL: SELECT * FROM "Supplier" WHERE id = $1;
  //      SELECT * FROM "Product" WHERE "supplierId" = $1;
  async findOne(id: number) {
    const supplier = await this.findWithProducts(id);
    // The photo as a signed link, like every other product response.
    return {
      ...supplier,
      products: supplier.products.map((p) => this.images.view(p)),
    };
  }

  private async findWithProducts(id: number) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: { products: true },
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
    if (supplier.products.length > 0) {
      throw new ConflictException(
        `Ky furnitor ka ${supplier.products.length === 1 ? '1 produkt' : `${supplier.products.length} produkte`} në katalog. Fshini ose zhvendosni produktet më parë.`,
      );
    }
    return this.prisma.supplier.delete({ where: { id } });
  }
}
