import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';

@Injectable()
export class PartnersService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreatePartnerDto) {
    return this.prisma.partner.create({ data: dto });
  }

  findAll() {
    return this.prisma.partner.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: number) {
    const partner = await this.prisma.partner.findUnique({
      where: { id },
      include: { projects: true },
    });
    if (!partner) {
      throw new NotFoundException(`Partneri ${id} nuk u gjet`);
    }
    return partner;
  }

  async update(id: number, dto: UpdatePartnerDto) {
    await this.findOne(id);
    return this.prisma.partner.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    const partner = await this.findOne(id);
    // The database won't delete a partner that still has projects; say why
    // instead of failing with a 500.
    if (partner.projects.length > 0) {
      throw new ConflictException(
        `Ky partner ka ${partner.projects.length === 1 ? '1 projekt' : `${partner.projects.length} projekte`}. Fshini ose zhvendosni projektet më parë.`,
      );
    }
    return this.prisma.partner.delete({ where: { id } });
  }
}
