import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isLogistics, roleUserSelect } from '../../common/company-roles';
import { AuthedRequest } from './auth.guard';
import { PrismaService } from '../../database/prisma.service';

export const NO_COMPANY_REPORT =
  'Raporti i kompanisë nuk është i hapur për menaxherin e stokut. Shihni raportin e stokut.';

// Keeps the stock manager out of the company-wide reports: his menu is
// stock only, so he gets GET /reports/stock instead. Access follows the job
// title in Company structure (see common/company-roles.ts), read fresh on
// each request since it can change while a token is valid.
@Injectable()
export class NoLogisticsGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const user = await this.prisma.user.findUnique({
      where: { id: request.user.sub },
      select: roleUserSelect,
    });
    if (isLogistics(user)) throw new ForbiddenException(NO_COMPANY_REPORT);
    return true;
  }
}
