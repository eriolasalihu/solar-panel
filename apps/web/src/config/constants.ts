import { PartnerType } from '@/interfaces';

export const PARTNER_TYPE_LABELS: Record<PartnerType, string> = {
  [PartnerType.BUSINESS]: 'Business',
  [PartnerType.RESIDENTIAL]: 'Residential',
  [PartnerType.PUBLIC_INSTITUTION]: 'Public institution',
  [PartnerType.RESELLER]: 'Reseller',
};

export const PARTNER_TYPE_COLORS: Record<PartnerType, string> = {
  [PartnerType.BUSINESS]: 'blue',
  [PartnerType.RESIDENTIAL]: 'green',
  [PartnerType.PUBLIC_INSTITUTION]: 'grape',
  [PartnerType.RESELLER]: 'orange',
};

export const PARTNER_TYPE_OPTIONS = Object.values(PartnerType).map((value) => ({
  value,
  label: PARTNER_TYPE_LABELS[value],
}));
