import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService) {}

  private async ensurePartnerExists(partnerId: number) {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId },
    });
    if (!partner) {
      throw new BadRequestException(`Partneri ${partnerId} nuk ekziston`);
    }
  }

  async create(dto: CreateContactDto) {
    await this.ensurePartnerExists(dto.partnerId);
    return this.prisma.contact.create({ data: dto });
  }

  findAll(partnerId?: number) {
    return this.prisma.contact.findMany({
      where: partnerId !== undefined ? { partnerId } : undefined,
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      include: { partner: { select: { id: true, name: true } } },
    });
  }

  async findOne(id: number) {
    const contact = await this.prisma.contact.findUnique({
      where: { id },
      include: { partner: true },
    });
    if (!contact) {
      throw new NotFoundException(`Kontakti ${id} nuk u gjet`);
    }
    return contact;
  }

  async update(id: number, dto: UpdateContactDto) {
    await this.findOne(id);
    if (dto.partnerId !== undefined) {
      await this.ensurePartnerExists(dto.partnerId);
    }
    return this.prisma.contact.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.contact.delete({ where: { id } });
  }
}
