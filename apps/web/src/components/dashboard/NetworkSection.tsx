import { Box } from '@mantine/core';
import { useId } from 'react';
import { SectionHeader } from '@/components/common';
import { ENTITY_COLORS } from '@/config';
import type { IPartner, IProjectListItem, ISupplier } from '@/interfaces';
import { monthlySeries } from '@/utils';
import DataHealthCard from './DataHealthCard';
import GrowthCard from './GrowthCard';
import PartnerMixCard from './PartnerMixCard';
import SupplyFlowCard from './SupplyFlowCard';

const GROWTH_MONTHS = 12;

type NetworkSectionProps = {
  partners: IPartner[];
  suppliers: ISupplier[];
  deals: IProjectListItem[];
  countries: string[];
  contactCount: number;
  partnersWithContactCount: number;
  activeDeals: number;
  valuedDeals: number;
  ownedDeals: number;
  loading: boolean;
};

// Lower half of the Overview: growth, partner mix, data quality, supply chain.
const NetworkSection = ({
  partners,
  suppliers,
  deals,
  countries,
  contactCount,
  partnersWithContactCount,
  activeDeals,
  valuedDeals,
  ownedDeals,
  loading,
}: NetworkSectionProps) => {
  const headingId = useId();
  return (
    <Box component='section' aria-labelledby={headingId}>
      <SectionHeader id={headingId} title='Rrjeti' className='mb-3 mt-2' />
      <Box className='grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6 xl:grid-cols-12'>
        <Box className='min-w-0 lg:col-span-2 xl:col-span-5'>
          <GrowthCard
            series={[
              {
                key: 'partners',
                label: 'Partnerët',
                unit: ['partner', 'partnerë'],
                color: ENTITY_COLORS.partners,
                months: monthlySeries(partners, GROWTH_MONTHS),
              },
              {
                key: 'deals',
                label: 'Projektet',
                unit: ['projekt', 'projekte'],
                color: ENTITY_COLORS.deals,
                months: monthlySeries(deals, GROWTH_MONTHS),
              },
              {
                key: 'suppliers',
                label: 'Furnitorët',
                unit: ['furnitor', 'furnitorë'],
                color: ENTITY_COLORS.suppliers,
                months: monthlySeries(suppliers, GROWTH_MONTHS),
              },
            ]}
          />
        </Box>
        <Box className='min-w-0 xl:col-span-4'>
          <PartnerMixCard partners={partners} />
        </Box>
        <Box className='min-w-0 xl:col-span-3'>
          <DataHealthCard
            metrics={[
              {
                label: 'Projekte aktive me vlerë',
                count: valuedDeals,
                total: activeDeals,
              },
              {
                label: 'Projekte aktive me përgjegjës',
                count: ownedDeals,
                total: activeDeals,
              },
              {
                label: 'Partnerë me person kontakti',
                count: partnersWithContactCount,
                total: partners.length,
              },
            ]}
          />
        </Box>
        <Box className='min-w-0 lg:col-span-2 xl:col-span-12'>
          <SupplyFlowCard
            suppliers={suppliers.length}
            countries={countries}
            partners={partners.length}
            contacts={contactCount}
            loading={loading}
          />
        </Box>
      </Box>
    </Box>
  );
};

export default NetworkSection;
