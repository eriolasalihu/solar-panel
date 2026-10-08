import type { FormModalState, PersonRef } from './common';
import type { DealPhase } from './deals';

export enum Department {
  MANAGEMENT = 'MANAGEMENT',
  SALES = 'SALES',
  PROCUREMENT = 'PROCUREMENT',
  OPERATIONS = 'OPERATIONS',
  FINANCE = 'FINANCE',
  MARKETING = 'MARKETING',
}

export interface IEmployee {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  department: Department;
  /** Short title, e.g. "Owner", "Engineer". */
  role: string;
  responsibilities: string | null;
  roles: { id: number; name: string }[];
  createdAt: string;
}

export type EmployeePayload = Pick<
  IEmployee,
  'fullName' | 'email' | 'phone' | 'department' | 'role' | 'responsibilities'
>;

export interface ICompanyRole {
  id: number;
  name: string;
  description: string | null;
  employeeId: number | null;
  employee: PersonRef | null;
}

export interface IExternalParty {
  id: number;
  name: string;
  description: string | null;
  managedById: number | null;
  managedBy: PersonRef | null;
}

export interface IPersonDuty {
  phase: DealPhase;
  phaseNumber: number;
  phaseLabel: string;
  duty: string;
  isLead: boolean;
  role: string;
}

export interface IStructurePerson extends Omit<IEmployee, 'roles'> {
  roles: { id: number; name: string }[];
  openTasks: number;
  openDeals: number;
  phasesLed: number;
  duties: IPersonDuty[];
  overloaded: boolean;
  overloadReason: string | null;
}

export interface ICompanyStructure {
  people: IStructurePerson[];
  externalParties: IExternalParty[];
  roleCount: number;
  thresholds: { phasesLed: number; openTasks: number };
}

export interface PersonFormState extends FormModalState {
  person?: IStructurePerson;
}

export interface PartyFormState extends FormModalState {
  party?: IExternalParty;
}
