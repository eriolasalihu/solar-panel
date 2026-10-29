import { SetMetadata } from '@nestjs/common';

export const FIELD_WORKER_ALLOWED_KEY = 'fieldWorkerAllowed';

// Field workers (User.kind FIELD_WORKER: the subcontractor's site foreman,
// phone + PIN) are refused on every route by the AuthGuard, except those
// marked with this: GET /auth/me, /notifications, /field/my/*, the field
// events. Secure by default: a new route is closed to them unless marked.
export const FieldWorkerAllowed = () =>
  SetMetadata(FIELD_WORKER_ALLOWED_KEY, true);
