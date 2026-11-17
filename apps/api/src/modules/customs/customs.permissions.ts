import {
  CustomsDestination,
  CustomsReleaseStatus,
  StockRole,
} from '@prisma/client';

// Who may do what in "Stoku doganor": the ONE place for it (spec section 6).
// Permissions belong to roles, not to names. The roles come from what the
// app already has: User.stockRole, plus User.customsFinance for Financa.
// Change a rule here and both the API checks and the flags the page gets
// (`can` in the board) follow.

export const CustomsRole = {
  ADMIN: 'ADMIN', // Edon, Vigan
  LOGISTICS: 'LOGISTICS', // Besi (stock manager)
  FINANCE: 'FINANCE', // Erza
  ENGINEER: 'ENGINEER', // Rroni, Agoni
} as const;
export type CustomsRole = (typeof CustomsRole)[keyof typeof CustomsRole];

/** What the checks need of a login. */
export interface CustomsUser {
  id: number;
  stockRole: StockRole;
  customsFinance: boolean;
}

/** Select this on a user to call the helpers below. */
export const customsUserSelect = {
  id: true,
  stockRole: true,
  customsFinance: true,
} as const;

/** A login's customs roles (Financa can come on top of a stock role). */
export function rolesOf(user: CustomsUser): CustomsRole[] {
  const roles: CustomsRole[] = [];
  if (user.stockRole === StockRole.ADMIN) roles.push(CustomsRole.ADMIN);
  if (user.stockRole === StockRole.MANAGER) roles.push(CustomsRole.LOGISTICS);
  if (user.stockRole === StockRole.REQUESTER) roles.push(CustomsRole.ENGINEER);
  if (user.customsFinance) roles.push(CustomsRole.FINANCE);
  return roles;
}

const { ADMIN, LOGISTICS, FINANCE, ENGINEER } = CustomsRole;

/** The actions outside the six steps, and the roles that may do each. */
export const CUSTOMS_ACTIONS = {
  /** Customs value, duty, VAT, storage cost, the sums. */
  seeAmounts: [ADMIN, FINANCE],
  seeTransportCost: [ADMIN, LOGISTICS, FINANCE],
  /** "Shto dërgesë doganore", and editing a shipment. */
  writeShipment: [ADMIN, LOGISTICS],
  uploadShipmentDocument: [ADMIN, LOGISTICS, FINANCE],
  /** Reserve for a project; change or remove a reservation. */
  reserve: [ADMIN, LOGISTICS],
  /** Customs value, duty rate, VAT rate, storage cost. */
  changeSettings: [ADMIN, FINANCE],
  /** Step 1: whoever needs the material. */
  request: [ADMIN, LOGISTICS, ENGINEER],
  /** The destination or the receiver of an open release. */
  changeDestination: [ADMIN, LOGISTICS],
  /** Besi may prepare the transport from the approval on. */
  prepareTransport: [ADMIN, LOGISTICS],
  undoStep: [ADMIN],
  /** The quantity of a shipment that already has a release. */
  correctShipmentQuantity: [ADMIN],
} as const satisfies Record<string, readonly CustomsRole[]>;

export type CustomsAction = keyof typeof CUSTOMS_ACTIONS;

export const can = (user: CustomsUser, action: CustomsAction) => {
  const allowed: readonly CustomsRole[] = CUSTOMS_ACTIONS[action];
  return rolesOf(user).some((role) => allowed.includes(role));
};

/** Every action as a flag, for the page. */
export const permissionsOf = (user: CustomsUser) =>
  Object.fromEntries(
    (Object.keys(CUSTOMS_ACTIONS) as CustomsAction[]).map((action) => [
      action,
      can(user, action),
    ]),
  ) as Record<CustomsAction, boolean>;

// ---------- The six steps ----------

export const FIRST_STEP = 1;
export const APPROVAL_STEP = 2;
export const PAYMENT_STEP = 3;
/** The step that takes the goods out of customs. */
export const RELEASE_STEP = 4;
export const TRANSPORT_STEP = 5;
export const LAST_STEP = 6;

/** What the step checks need of a release. */
export interface StepRelease {
  status: CustomsReleaseStatus;
  currentStep: number;
  destination: CustomsDestination;
  requestedById: number;
}

/**
 * The role whose turn a step is. Step 2 is the stock manager's, but nobody
 * approves their own request: when the manager asked, it is an admin's.
 * Step 6: an engineer on site, the stock manager at a depot.
 */
export function stepRole(
  step: number,
  release: Pick<StepRelease, 'destination'>,
  requestedByLogistics = false,
): CustomsRole {
  switch (step) {
    case APPROVAL_STEP:
      return requestedByLogistics ? ADMIN : LOGISTICS;
    case PAYMENT_STEP:
    case RELEASE_STEP:
      return FINANCE;
    case TRANSPORT_STEP:
      return LOGISTICS;
    case LAST_STEP:
      return release.destination === CustomsDestination.SITE
        ? ENGINEER
        : LOGISTICS;
    default:
      throw new Error(`No role for step ${step}`);
  }
}

/**
 * May this login complete this step of the release? An admin may complete
 * any step. Everyone else only the steps of their own role, and never the
 * approval of their own request. (That the step is the current one is the
 * service's check: the order is fixed.)
 */
export function canCompleteStep(
  user: CustomsUser,
  step: number,
  release: Pick<StepRelease, 'destination' | 'requestedById'>,
): boolean {
  if (step < APPROVAL_STEP || step > LAST_STEP) return false;
  const roles = rolesOf(user);
  if (roles.includes(ADMIN)) return true;
  if (step === APPROVAL_STEP && release.requestedById === user.id) {
    return false;
  }
  return roles.includes(stepRole(step, release));
}

/**
 * Cancel: the person who asked until customs is paid (step 3 not done); an
 * admin until the release (step 4 not done). After the release the goods
 * are out of customs: the destination is changed instead.
 */
export function canCancel(user: CustomsUser, release: StepRelease): boolean {
  if (release.status !== CustomsReleaseStatus.ACTIVE) return false;
  if (rolesOf(user).includes(ADMIN)) {
    return release.currentStep <= RELEASE_STEP;
  }
  return (
    release.requestedById === user.id && release.currentStep <= PAYMENT_STEP
  );
}

/**
 * Correct what a completed step recorded: the person who completed it,
 * until the next step is completed; after that only an admin.
 */
export function canCorrectStep(
  user: CustomsUser,
  step: number,
  release: StepRelease,
  doneById: number | null,
): boolean {
  if (rolesOf(user).includes(ADMIN)) return true;
  const nextStillOpen =
    release.status === CustomsReleaseStatus.ACTIVE &&
    release.currentStep === step + 1;
  return nextStillOpen && doneById === user.id;
}

/** An admin takes a release one step back while it is not yet received. */
export const canUndoStep = (user: CustomsUser, release: StepRelease) =>
  can(user, 'undoStep') &&
  release.status === CustomsReleaseStatus.ACTIVE &&
  release.currentStep > APPROVAL_STEP;
