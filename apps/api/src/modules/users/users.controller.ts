import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { UsersService } from './users.service';

// "Përdoruesit": office logins, admins only. Passwords are reset with
// PATCH /auth/users/:id/password; the Terreni reporters (phone + PIN) live
// under /terreni/reporters.
@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** List users */
  @Get()
  @StockRoles('ADMIN')
  findAll() {
    return this.users.findAll();
  }

  /** Add a user */
  @Post()
  @StockRoles('ADMIN')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  /** Update, deactivate or reactivate a user */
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
