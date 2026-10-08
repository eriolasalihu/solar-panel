import type { MantineColor } from '@mantine/core';
import {
  IconBuildingBank,
  IconBuildingSkyscraper,
  IconBuildingStore,
  IconHome,
  type Icon,
} from '@tabler/icons-react';
import { PartnerType } from '@/interfaces';

export const PARTNER_TYPE_LABELS: Record<PartnerType, string> = {
  [PartnerType.BUSINESS]: 'Biznes',
  [PartnerType.RESIDENTIAL]: 'Shtëpi',
  [PartnerType.PUBLIC_INSTITUTION]: 'Institucion publik',
  [PartnerType.RESELLER]: 'Rishitës',
};

/** The icon on the partner type's TagPill (a category, so a neutral chip). */
export const PARTNER_TYPE_ICONS: Record<PartnerType, Icon> = {
  [PartnerType.BUSINESS]: IconBuildingSkyscraper,
  [PartnerType.RESIDENTIAL]: IconHome,
  [PartnerType.PUBLIC_INSTITUTION]: IconBuildingBank,
  [PartnerType.RESELLER]: IconBuildingStore,
};

/** Chart colour of each partner type (data, not chrome): see partnerTypeHex. */
export const PARTNER_TYPE_COLORS: Record<PartnerType, MantineColor> = {
  [PartnerType.BUSINESS]: 'blue',
  [PartnerType.RESIDENTIAL]: 'green',
  [PartnerType.PUBLIC_INSTITUTION]: 'grape',
  [PartnerType.RESELLER]: 'orange',
};

export const PARTNER_TYPE_OPTIONS = Object.values(PartnerType).map((value) => ({
  value,
  label: PARTNER_TYPE_LABELS[value],
}));
