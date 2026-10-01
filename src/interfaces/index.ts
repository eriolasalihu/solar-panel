import type { ReactNode } from 'react';

// Mirrors the Prisma schema in nestjs-api (prisma/schema.prisma).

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

export interface TableHeader<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

/** Nest's default error body (ValidationPipe sends `message` as a list). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}
