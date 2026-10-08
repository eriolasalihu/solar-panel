import {
  ArgumentsHost,
  Catch,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

// Services check "does it exist / is it still used" before writing, which
// gives friendly messages. This filter covers what those checks can't: a
// concurrent request changing the data between the check and the write.
// Without it, those Prisma errors would reach the client as a bare 500.
function toHttpException(
  error: Prisma.PrismaClientKnownRequestError,
): HttpException | undefined {
  switch (error.code) {
    case 'P2002': {
      // Unique constraint, e.g. two users registering the same email at once.
      const target = error.meta?.target;
      const fields = Array.isArray(target) ? target.join(', ') : 'value';
      return new ConflictException(
        `Ekziston tashmë një regjistrim me këtë ${fields}`,
      );
    }
    case 'P2003':
      // Foreign key: a linked record is missing, or this one is still in use.
      return new ConflictException(
        'Ky ndryshim bie ndesh me të dhëna të lidhura. Rifreskoni faqen dhe provoni përsëri.',
      );
    case 'P2025':
      // Update/delete of a row that no longer exists.
      return new NotFoundException('Regjistrimi nuk u gjet');
    default:
      return undefined;
  }
}

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    // Unmapped codes fall through to Nest's default handling (logged, 500).
    super.catch(toHttpException(error) ?? error, host);
  }
}
