import { EmployeeDocKind, StockRole } from '@prisma/client';

// Who may see and change what on a profile (spec section 9). The ONE place
// for it: the API filters every payload through it and the page reads the
// same flags (`can`), so a part the viewer may not see is never sent.
//
// Roles come from what the app already has (discovery, section 3):
// - owner: an Administrator on Përdoruesit (User.stockRole = ADMIN);
// - finance: the "Financa" switch (User.customsFinance), Erza;
// - self: the login linked to this person (User.employeeId);
// - colleague: any other office login.

export type Viewer = 'owner' | 'finance' | 'self' | 'colleague';

export interface ProfileUser {
  id: number;
  stockRole: StockRole;
  customsFinance: boolean;
  employeeId: number | null;
}

export const profileUserSelect = {
  id: true,
  stockRole: true,
  customsFinance: true,
  employeeId: true,
} as const;

/** How this login relates to the profile of `employeeId`. */
export function viewerOf(user: ProfileUser, employeeId: number): Viewer {
  if (user.stockRole === StockRole.ADMIN) return 'owner';
  if (user.employeeId === employeeId) return 'self';
  if (user.customsFinance) return 'finance';
  return 'colleague';
}

/** The six tabs, in the spec's order (4.2). */
export const PROFILE_TABS = [
  'permbledhje',
  'personal',
  'punesimi',
  'pushimet',
  'paga',
  'dokumentet',
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export interface ProfileCan {
  /** Ndrysho profilin: name, position, department, reports to, status. */
  editHeader: boolean;
  /** The tabs this viewer sees; a tab not listed is not rendered. */
  tabs: ProfileTab[];
  /** Përmbledhje: which of its cards. */
  overviewPersonal: boolean;
  overviewAttention: boolean;
  /** Profili personal. */
  seePersonal: boolean;
  /** Address, private phone and email, the emergency contact. */
  editOwnContacts: boolean;
  /** Everything personal (name, birth date, personal number, education). */
  editPersonal: boolean;
  /** Punësimi › Kontrata. */
  seeContract: boolean;
  editContract: boolean;
  /** Punësimi › Përgjegjësitë (everyone sees them). */
  editDuties: boolean;
  /** Dokumentet: which kinds may be seen; empty = no tab. */
  documentKinds: EmployeeDocKind[];
  uploadDocuments: boolean;
  /** Shiko historikun. */
  seeAudit: boolean;
  /** Pushimet: the tab, the counters and the Përmbledhje ring. */
  seeLeave: boolean;
  /** Shto mungesë (approved at once), Aprovo / Refuzo, the holidays. */
  decideLeave: boolean;
  /** Kërko pushim and Jam i sëmurë, on the own profile. */
  askLeave: boolean;
  /** Paga dhe bonuset (hidden until "Shfaq"), and the overview row. */
  seePay: boolean;
  /** Ndrysho pagën, Shto bonus, the pay method (owners). */
  editPay: boolean;
  /** Certificates: the employee adds them, an owner confirms them. */
  addCertificate: boolean;
  confirmCertificate: boolean;
}

const ALL_KINDS = Object.values(EmployeeDocKind);

/** Pay documents only, for finance (spec 9, Dokumentet). */
export const PAY_DOCUMENT_KINDS: EmployeeDocKind[] = [
  EmployeeDocKind.KONTRATE,
  EmployeeDocKind.ANEKS,
  EmployeeDocKind.DEKLARATE_PRIMARE,
];

/** Spec section 9, cell by cell. */
export function profileCan(viewer: Viewer): ProfileCan {
  switch (viewer) {
    case 'owner':
      return {
        editHeader: true,
        tabs: [...PROFILE_TABS],
        overviewPersonal: true,
        overviewAttention: true,
        seePersonal: true,
        editOwnContacts: true,
        editPersonal: true,
        seeContract: true,
        editContract: true,
        editDuties: true,
        documentKinds: ALL_KINDS,
        uploadDocuments: true,
        seeAudit: true,
        seeLeave: true,
        decideLeave: true,
        askLeave: false,
        seePay: true,
        editPay: true,
        addCertificate: true,
        confirmCertificate: true,
      };
    case 'self':
      return {
        editHeader: false,
        tabs: [...PROFILE_TABS],
        overviewPersonal: true,
        overviewAttention: true,
        seePersonal: true,
        editOwnContacts: true,
        editPersonal: false,
        seeContract: true,
        editContract: false,
        editDuties: false,
        documentKinds: ALL_KINDS,
        uploadDocuments: true,
        seeAudit: false,
        seeLeave: true,
        decideLeave: false,
        askLeave: true,
        // D-2: the employee sees the own salary history and bonuses.
        seePay: true,
        editPay: false,
        addCertificate: true,
        confirmCertificate: false,
      };
    case 'finance':
      // Përmbledhje: the Punësimi and Pushimet cards only.
      return {
        editHeader: false,
        tabs: ['permbledhje', 'punesimi', 'pushimet', 'paga', 'dokumentet'],
        overviewPersonal: false,
        overviewAttention: false,
        seePersonal: false,
        editOwnContacts: false,
        editPersonal: false,
        seeContract: true,
        editContract: false,
        editDuties: false,
        documentKinds: PAY_DOCUMENT_KINDS,
        uploadDocuments: false,
        seeAudit: false,
        seeLeave: true,
        decideLeave: false,
        askLeave: false,
        seePay: true,
        editPay: false,
        addCertificate: false,
        confirmCertificate: false,
      };
    case 'colleague':
      // The header, plus Përgjegjësitë and Puna në platformë (8.0).
      return {
        editHeader: false,
        tabs: ['punesimi'],
        overviewPersonal: false,
        overviewAttention: false,
        seePersonal: false,
        editOwnContacts: false,
        editPersonal: false,
        seeContract: false,
        editContract: false,
        editDuties: false,
        documentKinds: [],
        uploadDocuments: false,
        seeAudit: false,
        // Only "në pushim deri…" on Struktura and Sot (spec 9).
        seeLeave: false,
        decideLeave: false,
        askLeave: false,
        seePay: false,
        editPay: false,
        addCertificate: false,
        confirmCertificate: false,
      };
  }
}

export const PROFILE_FORBIDDEN =
  'Nuk keni të drejtë për këtë pjesë të profilit.';
