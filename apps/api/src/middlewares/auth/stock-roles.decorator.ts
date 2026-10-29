import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { StockRole } from '@prisma/client';
import {
  STOCK_ROLE_KEY,
  StockRequestContext,
  StockRolesGuard,
} from './stock-roles.guard';

// The lowest stock role that may call a route; higher roles may too.
// Usage: @StockRoles('MANAGER') on a handler. Put it on handlers only (not
// on the controller as well), so the guard runs once per request.
export const StockRoles = (minimum: StockRole | keyof typeof StockRole) =>
  applyDecorators(
    SetMetadata(STOCK_ROLE_KEY, minimum),
    UseGuards(StockRolesGuard),
  );

// The caller's stock role, as loaded by StockRolesGuard.
// Usage: cancel(@CurrentStockRole() role: StockRole) { ... }
export const CurrentStockRole = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): StockRole => {
    const { stockRole } = ctx.switchToHttp().getRequest<StockRequestContext>();
    // Only on routes with @StockRoles, whose guard loads it first.
    if (!stockRole) throw new Error('@CurrentStockRole needs @StockRoles');
    return stockRole;
  },
);
