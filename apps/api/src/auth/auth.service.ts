import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, StockRole, User, UserKind } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { isOwner } from '../common/company-roles';
import { AuthResponse, JwtPayload, PublicUser } from './auth.types';
import { ChangePasswordDto } from './dto/change-password.dto';
import { normalizePhone } from '../field/field-progress';
import { ACCOUNT_INACTIVE } from './auth.guard';
import { LoginDto } from './dto/login.dto';
import { PinLoginDto } from './dto/pin-login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

// How much work bcrypt does per hash. 10 takes ~100ms: slow for an attacker
// guessing millions of passwords, unnoticeable for one login.
export const SALT_ROUNDS = 10;

// Field workers' PIN: 5 wrong tries lock the account for 15 minutes.
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 15;
const PIN_WRONG = 'Numri ose PIN-i është gabim.';
const PIN_LOCKED = 'Shumë përpjekje. Provoni pas 15 minutash.';
const LOCKED = 423; // HTTP 423 Locked (not in Nest's HttpStatus)

// Compared against when no user has the email, so a failed login always costs
// one bcrypt check. (A hash of a random string; it never matches.)
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), SALT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(adminId: number, dto: RegisterDto): Promise<PublicUser> {
    await this.requireAdmin(
      adminId,
      'Vetëm administratori mund të krijojë llogari',
    );
    const email = normalizeEmail(dto.email);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Ekziston tashmë një llogari me këtë email');
    }

    // Every new account is a Stock admin: the company asked that each one
    // can add, change and delete from the start. Roles can still be lowered
    // per person in Stoku → «Kush çka mund të bëjë».
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        passwordHash: await bcrypt.hash(dto.password, SALT_ROUNDS),
        stockRole: StockRole.ADMIN,
      },
      include: withEmployee,
    });
    return toPublicUser(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(dto.email) },
    });

    // Same message and the same bcrypt work whether the email or the password
    // is wrong, so neither the reply nor its timing reveals which emails exist.
    const ok = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    // Field workers log in with phone + PIN only (POST /auth/pin-login).
    if (!user || !ok || user.kind !== UserKind.STAFF) {
      throw new UnauthorizedException(
        'Email-i ose fjalëkalimi është i pasaktë',
      );
    }
    if (!user.active) throw new ForbiddenException(ACCOUNT_INACTIVE);
    return this.createSession(user);
  }

  /**
   * Field workers: phone + PIN. Wrong PIN 401; the 5th wrong PIN in a row
   * locks the account for 15 minutes (423, also while locked, without
   * checking the PIN); a right PIN on a deactivated account 403.
   */
  async pinLogin(dto: PinLoginDto): Promise<AuthResponse> {
    const phone = normalizePhone(dto.phone);
    const user = phone
      ? await this.prisma.user.findUnique({ where: { phone } })
      : null;
    const worker = user?.kind === UserKind.FIELD_WORKER ? user : null;

    if (worker?.lockedUntil && worker.lockedUntil > new Date()) {
      throw new HttpException(PIN_LOCKED, LOCKED);
    }
    // Always one bcrypt check, so the timing doesn't tell which numbers exist.
    const ok = await bcrypt.compare(dto.pin, worker?.pinHash ?? DUMMY_HASH);
    if (!worker || !worker.pinHash) {
      throw new UnauthorizedException(PIN_WRONG);
    }
    if (!ok) {
      // Atomic: two wrong tries at once both count.
      const [row] = await this.prisma.$queryRaw<{ failed: number }[]>`
        UPDATE "User" SET "failedPinAttempts" = "failedPinAttempts" + 1
        WHERE id = ${worker.id} RETURNING "failedPinAttempts" AS failed`;
      if (row && row.failed >= MAX_PIN_ATTEMPTS) {
        await this.prisma.user.update({
          where: { id: worker.id },
          data: {
            failedPinAttempts: 0,
            lockedUntil: new Date(Date.now() + PIN_LOCK_MINUTES * 60_000),
          },
        });
        throw new HttpException(PIN_LOCKED, LOCKED);
      }
      throw new UnauthorizedException(PIN_WRONG);
    }
    if (!worker.active) throw new ForbiddenException(ACCOUNT_INACTIVE);
    if (worker.failedPinAttempts > 0 || worker.lockedUntil) {
      await this.prisma.user.update({
        where: { id: worker.id },
        data: { failedPinAttempts: 0, lockedUntil: null },
      });
    }
    return this.createSession(worker);
  }

  async me(userId: number): Promise<PublicUser> {
    await this.findUser(userId);
    return toPublicUser(
      await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: withEmployee,
      }),
    );
  }

  async updateProfile(
    userId: number,
    dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    const current = await this.findUser(userId);
    const email =
      dto.email === undefined ? undefined : normalizeEmail(dto.email);

    if (email) {
      const taken = await this.prisma.user.findFirst({
        where: { email, NOT: { id: userId } },
      });
      if (taken) {
        throw new ConflictException(
          'Ekziston tashmë një llogari me këtë email',
        );
      }
    }

    // Who you are in the company decides what you may do (the owners give
    // tasks, the stock manager's short menu), so only an admin changes it.
    // A login not linked yet may link itself, but never to an owner.
    const relinking =
      dto.employeeId !== undefined && dto.employeeId !== current.employeeId;
    const isAdmin = current.stockRole === StockRole.ADMIN;
    if (relinking && !isAdmin && current.employeeId !== null) {
      throw new ForbiddenException(
        'Lidhjen me strukturën e kompanisë e ndryshon vetëm administratori.',
      );
    }

    if (dto.employeeId != null) {
      const employee = await this.prisma.employee.findUnique({
        where: { id: dto.employeeId },
        include: { user: true },
      });
      if (!employee) {
        throw new NotFoundException(`Punonjësi ${dto.employeeId} nuk u gjet`);
      }
      if (
        relinking &&
        !isAdmin &&
        isOwner({ stockRole: current.stockRole, employee })
      ) {
        throw new ForbiddenException(
          'Pronarët lidhen me llogarinë e tyre vetëm nga administratori.',
        );
      }
      if (employee.user && employee.user.id !== userId) {
        throw new ConflictException(
          `${employee.fullName} është lidhur tashmë me një llogari tjetër`,
        );
      }
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName?.trim(),
        email,
        employeeId: dto.employeeId,
      },
      include: withEmployee,
    });
    return toPublicUser(user);
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    const user = await this.findUser(userId);

    // Someone who finds an unlocked laptop shouldn't be able to take over
    // the account, so the current password is required.
    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    // 400, not 401: the session is fine, only the typed password is wrong.
    if (!ok) {
      throw new BadRequestException('Fjalëkalimi aktual është i pasaktë');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'Fjalëkalimi i ri duhet të jetë ndryshe nga ai aktual',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, SALT_ROUNDS) },
    });
  }

  // The person keeps any session already open on their devices; the old
  // password simply stops working for the next login.
  async resetPassword(
    adminId: number,
    userId: number,
    dto: ResetPasswordDto,
  ): Promise<void> {
    await this.requireAdmin(
      adminId,
      'Vetëm administratori mund të ndryshojë fjalëkalimin e dikujt tjetër',
    );
    const user = await this.findUser(userId);
    // Field workers log in with a PIN, which is reset in Terreni.
    if (user.kind !== UserKind.STAFF) {
      throw new BadRequestException(
        'Punëtorët e terrenit hyjnë me PIN; ndryshojeni te Terreni.',
      );
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, SALT_ROUNDS) },
    });
  }

  private async requireAdmin(userId: number, message: string): Promise<void> {
    const user = await this.findUser(userId);
    if (user.stockRole !== StockRole.ADMIN)
      throw new ForbiddenException(message);
  }

  private async findUser(userId: number): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    // The token is valid but the account was deleted.
    if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
    return user;
  }

  private async createSession(user: User): Promise<AuthResponse> {
    const payload: JwtPayload = { sub: user.id };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: toPublicUser(
        await this.prisma.user.findUniqueOrThrow({
          where: { id: user.id },
          include: withEmployee,
        }),
      ),
    };
  }
}

// "Arta@Example.com " and "arta@example.com" are the same account.
const normalizeEmail = (email: string) => email.trim().toLowerCase();

const withEmployee = {
  employee: { select: { id: true, fullName: true, role: true } },
  contractor: { select: { id: true, name: true } },
} satisfies Prisma.UserInclude;

const toPublicUser = ({
  id,
  fullName,
  email,
  createdAt,
  employee,
  stockRole,
  kind,
  phone,
  contractor,
}: Prisma.UserGetPayload<{ include: typeof withEmployee }>): PublicUser => ({
  id,
  fullName,
  email,
  createdAt,
  employee,
  stockRole,
  kind,
  phone,
  contractor,
});
