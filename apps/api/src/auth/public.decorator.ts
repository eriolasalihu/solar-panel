import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Every route needs a login token by default (see AuthGuard).
// Put @Public() on a route to let anyone call it, e.g. login and register.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
