import type { Department } from '@/interfaces';

// The profile itself (phase 1): header, rights, tabs, documents, inputs.

export type Viewer = 'owner' | 'finance' | 'self' | 'colleague';
export type EmployeeStatus = 'AKTIV' | 'LARGUAR';
export type ContractType = 'PA_AFAT' | 'ME_AFAT' | 'PUNE_SPECIFIKE';
export type ContractKind = 'CONTRACT' | 'ANNEX';
export type EmployeeDocKind =
  | 'KONTRATE'
  | 'ANEKS'
  | 'LETERNJOFTIM'
  | 'DIPLOME'
  | 'DEKLARATE_PRIMARE'
  | 'CERTIFIKATE'
  | 'RAPORT_MJEKU'
  | 'TJETER';
export type ProfileTabName =
  'permbledhje' | 'personal' | 'punesimi' | 'pushimet' | 'paga' | 'dokumentet';
export type PayMethod = 'BANKE' | 'TJETER';
export type CertificateState = 'VLEN' | 'SKADON' | 'SKADUAR';
export type AbsenceKind = 'VJETOR' | 'MJEKESOR' | 'LEJE' | 'PA_PAGESE';
export type LejeReason = 'MARTESE' | 'LINDJE' | 'VDEKJE' | 'DHURIM_GJAKU';
export type AbsenceState = 'KERKUAR' | 'APROVUAR' | 'REFUZUAR' | 'ANULUAR';

export interface ProfileMe {
  enabled: boolean;
  employeeId: number | null;
  isOwner: boolean;
}

export interface ProfileCan {
  editHeader: boolean;
  tabs: ProfileTabName[];
  overviewPersonal: boolean;
  overviewAttention: boolean;
  seePersonal: boolean;
  editOwnContacts: boolean;
  editPersonal: boolean;
  seeContract: boolean;
  editContract: boolean;
  editDuties: boolean;
  documentKinds: EmployeeDocKind[];
  uploadDocuments: boolean;
  seeAudit: boolean;
  /** Pushimet: the tab, counters, ring. */
  seeLeave: boolean;
  /** Shto mungesë, Aprovo / Refuzo (owners). */
  decideLeave: boolean;
  /** Kërko pushim, Jam i sëmurë (own profile). */
  askLeave: boolean;
  /** Paga dhe bonuset (amounts only after "Shfaq"). */
  seePay: boolean;
  editPay: boolean;
  /** Certificates: the employee adds, an owner confirms. */
  addCertificate: boolean;
  confirmCertificate: boolean;
}

export interface ProfileDocument {
  id: number;
  kind: EmployeeDocKind;
  name: string;
  mimeType: string;
  size: number;
  note: string | null;
  uploadedBy: string | null;
  uploadedAt: string;
  /** Signed, expires in 15 minutes: open it through apiFileUrl. */
  url: string;
}

export interface AttentionItem {
  kind:
    | 'leave_request'
    | 'contract_ends'
    | 'contract_ended'
    | 'probation_ends'
    | 'document_missing'
    | 'carry_unused'
    | 'sick_many'
    | 'cert_expired'
    | 'cert_expires';
  date: string | null;
  /** A leave request's last day. */
  endDate: string | null;
  days: number | null;
  documentKind: EmployeeDocKind | null;
  tab: 'punesimi' | 'dokumentet' | 'pushimet' | 'personal';
  absenceId: number | null;
  absenceKind: AbsenceKind | null;
  count: number | null;
  /** cert_*: the certificate. */
  name: string | null;
  certificateId: number | null;
}

export interface ProfileCertificate {
  id: number;
  name: string;
  issuedOn: string | null;
  expiresOn: string | null;
  state: CertificateState;
  days: number | null;
  /** Expired or soon, and not replaced by a newer one. */
  due: boolean;
  confirmed: { at: string; by: string | null } | null;
  document: ProfileDocument | null;
}

export interface ProfileContract {
  id: number;
  type: ContractType | null;
  number: string | null;
  signedOn: string | null;
  startsOn: string;
  endsOn: string | null;
  daysLeft: number | null;
  probationEndsOn: string | null;
  hoursPerWeek: number | null;
  workplace: string | null;
  noticeDays: number | null;
  document: ProfileDocument | null;
}

export interface ProfileContractRow {
  id: number;
  kind: ContractKind;
  type: ContractType | null;
  number: string | null;
  startsOn: string;
  endsOn: string | null;
  note: string | null;
  cancelled: { at: string; note: string | null } | null;
  document: ProfileDocument | null;
  createdBy: string | null;
  createdAt: string;
}

export interface ProfilePayload {
  today: string;
  viewer: Viewer;
  can: ProfileCan;
  header: {
    id: number;
    fullName: string;
    role: string;
    department: Department;
    status: EmployeeStatus;
    leftOn: string | null;
    reportsTo: { id: number; fullName: string } | null;
    email: string | null;
    phone: string | null;
    hasLogin: boolean;
    isSelf: boolean;
    /** "Në pushim deri …": an approved absence covers today. */
    awayUntil: string | null;
    /** The Pushimet tab's small count. */
    openRequests: number;
  };
  overview: {
    attention: AttentionItem[] | null;
    educationLine: string | null;
    /** The ring (8.1); null when the viewer may not see leave. */
    leave: {
      year: number;
      used: number;
      left: number;
      total: number;
      sick: { used: number; of: number };
      leje: number;
      unpaid: number;
    } | null;
    /** "Paga bruto € •••• Shfaq": never an amount (rule A-4). */
    payRow: boolean;
  } | null;
  personal: {
    legalName: string | null;
    bornOn: string | null;
    personalNoMasked: string | null;
    address: string | null;
    privatePhone: string | null;
    privateEmail: string | null;
    emergency: {
      name: string | null;
      relation: string | null;
      phone: string | null;
    };
    education: {
      id: number;
      degree: string;
      field: string | null;
      school: string;
      year: number | null;
      document: ProfileDocument | null;
    }[];
    diplomaUploaded: boolean;
    certificates: ProfileCertificate[];
    certReminderDays: number;
  } | null;
  employment: {
    contract: ProfileContract | null;
    since: string | null;
    tenure: string | null;
    contracts: ProfileContractRow[];
    duties: string[];
    platform: {
      openTasks: number;
      projects: number;
      phasesLed: number;
      access: string[];
    };
    reminderDays: number;
  };
  documents: {
    rows: {
      kind: EmployeeDocKind;
      label: string;
      required: boolean;
      present: boolean;
      documents: ProfileDocument[];
    }[];
    others: ProfileDocument[];
    done: number;
    total: number;
    missing: number;
    lastChange: { at: string; by: string | null; detail: string } | null;
  } | null;
}

export interface ProfilePerson {
  id: number;
  fullName: string;
  role: string;
  department: Department;
  status: EmployeeStatus;
}

export interface ProfileSummary {
  employeeId: number;
  status: EmployeeStatus;
  contractEndsOn: string | null;
  /** "Në pushim deri …" (everyone). */
  awayUntil: string | null;
  /** Annual days left this year, where the viewer may see it. */
  leaveLeft: number | null;
}

export interface AuditRow {
  id: number;
  at: string;
  by: string | null;
  action: string;
  detail: string;
}

export interface HeaderInput {
  fullName?: string;
  role?: string;
  department?: Department;
  reportsToId?: number | null;
  email?: string | null;
  phone?: string | null;
}

export interface PersonalInput {
  legalName?: string | null;
  bornOn?: string | null;
  personalNo?: string | null;
  address?: string | null;
  privatePhone?: string | null;
  privateEmail?: string | null;
  emergencyName?: string | null;
  emergencyRelation?: string | null;
  emergencyPhone?: string | null;
}

export interface EducationInput {
  degree: string;
  field?: string;
  school: string;
  year?: number | null;
}

export interface ContractInput {
  kind: ContractKind;
  type?: ContractType | null;
  number?: string | null;
  signedOn?: string | null;
  startsOn: string;
  endsOn?: string | null;
  probationEndsOn?: string | null;
  hoursPerWeek?: number | null;
  workplace?: string | null;
  noticeDays?: number | null;
  note?: string | null;
}
