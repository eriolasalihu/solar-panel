import { StockRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

// PATCH /stock/users/:id
export class UpdateStockRoleDto {
  @IsEnum(StockRole)
  stockRole: StockRole;
}
