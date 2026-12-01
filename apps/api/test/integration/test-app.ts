import { randomUUID } from 'crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { StockRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/database/prisma.service';

/**
 * The whole API, configured exactly like main.ts, on the test database.
 * Requests go through the real guards, validation, transactions and locks.
 */
export async function startTestApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication = moduleRef.createNestApplication({
    bufferLogs: true,
  });
  configureApp(app);
  // One listening port for the whole file: without it supertest opens and
  // closes a port per request, which now and then ends in "socket hang up".
  await app.listen(0, '127.0.0.1');

  const prisma = app.get(PrismaService);
  const jwt = app.get(JwtService);
  const fixtures = new Fixtures(prisma);

  /** Requests as this user (their login token in the header). */
  const as = (userId: number) => {
    const auth = `Bearer ${jwt.sign({ sub: userId })}`;
    const http = request(app.getHttpServer());
    return {
      get: (url: string) => http.get(url).set('Authorization', auth),
      post: (url: string, body: object = {}) =>
        http.post(url).set('Authorization', auth).send(body),
      patch: (url: string, body: object = {}) =>
        http.patch(url).set('Authorization', auth).send(body),
      delete: (url: string) => http.delete(url).set('Authorization', auth),
      put: (url: string, body: object = {}) =>
        http.put(url).set('Authorization', auth).send(body),
      /** multipart/form-data: one file in `field`, plus text fields. */
      upload: (
        url: string,
        field: string,
        file: { buffer: Buffer; name: string },
        fields: Record<string, string> = {},
      ) => {
        const req = http.post(url).set('Authorization', auth);
        for (const [k, v] of Object.entries(fields)) void req.field(k, v);
        return req.attach(field, file.buffer, file.name);
      },
      /** multipart/form-data with PUT (a Terreni report photo). */
      putUpload: (
        url: string,
        field: string,
        file: { buffer: Buffer; name: string },
        fields: Record<string, string> = {},
      ) => {
        const req = http.put(url).set('Authorization', auth);
        for (const [k, v] of Object.entries(fields)) void req.field(k, v);
        return req.attach(field, file.buffer, file.name);
      },
      /** No login: a public (signed) link. */
      public: (url: string) => request(app.getHttpServer()).get(url),
    };
  };

  return { app, prisma, fixtures, as };
}

/** Minimal rows for a test; every name is unique, so tests don't collide. */
export class Fixtures {
  constructor(private readonly prisma: PrismaService) {}

  private unique(label: string) {
    return `${label} ${randomUUID().slice(0, 8)}`;
  }

  async user(stockRole: StockRole, employeeId?: number) {
    const name = this.unique('User');
    return this.prisma.user.create({
      data: {
        fullName: name,
        email: `${name.replace(/\W/g, '-').toLowerCase()}@test.local`,
        passwordHash: 'not-used',
        stockRole,
        employeeId,
      },
    });
  }

  employee() {
    return this.prisma.employee.create({
      data: {
        fullName: this.unique('Employee'),
        department: 'OPERATIONS',
        role: 'Project manager',
      },
    });
  }

  async project(managerId?: number) {
    const partner = await this.prisma.partner.create({
      data: { name: this.unique('Client'), type: 'BUSINESS' },
    });
    const title = this.unique('Project');
    return this.prisma.project.create({
      data: {
        code: `IT-${title.replace(/\W/g, '')}`,
        title,
        partnerId: partner.id,
        managerId,
      },
    });
  }

  async product(stockQuantity = 0) {
    const supplier = await this.prisma.supplier.create({
      data: { name: this.unique('Supplier') },
    });
    const name = this.unique('Product');
    return this.prisma.product.create({
      data: {
        name,
        sku: `IT-${name.replace(/\W/g, '')}`,
        category: 'PANEL',
        unitCost: 100,
        salePrice: 150,
        supplierId: supplier.id,
        stockQuantity,
        suppliers: { create: { supplierId: supplier.id } },
      },
    });
  }

  stockOf(productId: number) {
    return this.prisma.product
      .findUniqueOrThrow({ where: { id: productId } })
      .then((p) => p.stockQuantity);
  }
}
