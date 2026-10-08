import type { FormModalState } from './common';

export enum PartnerType {
  BUSINESS = 'BUSINESS',
  RESIDENTIAL = 'RESIDENTIAL',
  PUBLIC_INSTITUTION = 'PUBLIC_INSTITUTION',
  RESELLER = 'RESELLER',
}

export interface IPartner {
  id: number;
  name: string;
  type: PartnerType;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ISupplier {
  id: number;
  name: string;
  country: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

// Request bodies for POST/PATCH. Nullable fields accept null to clear them.
export type PartnerPayload = Omit<IPartner, 'id' | 'createdAt' | 'updatedAt'>;
export type SupplierPayload = Omit<ISupplier, 'id' | 'createdAt' | 'updatedAt'>;

export interface IContact {
  id: number;
  firstName: string;
  lastName: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
  notes: string | null;
  partnerId: number;
  partner: { id: number; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface PartnerFormState extends FormModalState {
  partner?: IPartner;
}

export interface SupplierFormState extends FormModalState {
  supplier?: ISupplier;
}
