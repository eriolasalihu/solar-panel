import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { StockRoles } from '../stock/stock-roles.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { UsersService } from './users.service';

// "Përdoruesit": office logins, admins only. Passwords are reset with
// PATCH /auth/users/:id/password; field workers live under /field/workers.
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @StockRoles('ADMIN')
  findAll() {
    return this.users.findAll();
  }

  @Post()
  @StockRoles('ADMIN')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @StockRoles('ADMIN')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUserId() userId: number,
  ) {
    return this.users.update(id, dto, userId);
  }
}
