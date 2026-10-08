import type { FormModalState } from './common';
import type { IPartner, PartnerType } from './partners';

export enum LeadSource {
  WEBSITE = 'WEBSITE',
  REFERRAL = 'REFERRAL',
  SOCIAL_MEDIA = 'SOCIAL_MEDIA',
  PHONE = 'PHONE',
  WALK_IN = 'WALK_IN',
  EVENT = 'EVENT',
  OTHER = 'OTHER',
}

export enum LeadStatus {
  NEW = 'NEW',
  CONTACTED = 'CONTACTED',
  QUALIFIED = 'QUALIFIED',
  CONVERTED = 'CONVERTED',
  LOST = 'LOST',
}

export interface ILead {
  id: number;
  fullName: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  partnerType: PartnerType;
  source: LeadSource;
  status: LeadStatus;
  estimatedKw: number | null;
  notes: string | null;
  partnerId: number | null;
  partner: { id: number; name: string } | null;
  convertedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LeadPayload = Pick<
  ILead,
  | 'fullName'
  | 'company'
  | 'email'
  | 'phone'
  | 'city'
  | 'partnerType'
  | 'source'
  | 'estimatedKw'
  | 'notes'
> & { status: Exclude<LeadStatus, LeadStatus.CONVERTED> };

export interface ConvertLeadPayload {
  createProject: boolean;
  projectTitle?: string;
}

export interface ConvertLeadResult {
  lead: ILead;
  partner: IPartner;
  /** The project created with it, if asked for. */
  project: { id: number; title: string } | null;
}

export interface LeadFormState extends FormModalState {
  lead?: ILead;
}
