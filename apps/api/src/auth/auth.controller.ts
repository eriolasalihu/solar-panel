import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { JwtPayload } from './auth.types';
import { ChangePasswordDto } from './dto/change-password.dto';
import { FieldWorkerAllowed } from './field-worker.decorator';
import { LoginDto } from './dto/login.dto';
import { LoginThrottlerGuard } from './login-throttler.guard';
import { PinLoginDto } from './dto/pin-login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Public } from './public.decorator';

// Every route here starts with /auth
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Admins only: there is no public sign-up. The admin stays logged in as
  // themselves; the new account logs in on its own with the password given.
  @Post('register')
  register(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: RegisterDto,
  ) {
    return this.authService.register(req.user.sub, dto);
  }

  // 200 instead of Nest's default 201: logging in doesn't create anything.
  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Field workers: phone + PIN -> the same { accessToken, user } as login.
  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('pin-login')
  @HttpCode(200)
  pinLogin(@Body() dto: PinLoginDto) {
    return this.authService.pinLogin(dto);
  }

  // Needs a token: returns who is logged in (field workers too).
  @FieldWorkerAllowed()
  @Get('me')
  me(@Req() req: Request & { user: JwtPayload }) {
    return this.authService.me(req.user.sub);
  }

  // Edit your own name/email.
  @Patch('me')
  updateMe(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(req.user.sub, dto);
  }

  // 204: nothing to send back, the password just changed.
  @Patch('me/password')
  @HttpCode(204)
  changePassword(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(req.user.sub, dto);
  }

  // Admins only: a new password for someone who forgot theirs. 204, like
  // changing your own.
  @Patch('users/:id/password')
  @HttpCode(204)
  resetPassword(
    @Req() req: Request & { user: JwtPayload },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.authService.resetPassword(req.user.sub, id, dto);
  }
}
