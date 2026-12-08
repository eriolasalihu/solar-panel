import { Box } from '@mantine/core';
import type { ContractKind, ProfilePayload } from '../../api/employeeProfile';
import type { CancelTarget } from '../modals';
import { ContractCard, DutiesCard, PlatformCard, RenewalBanner } from '.';

// Board 4, "Punësimi": the renewal banner, the contract, every contract and
// annex, the duties and "Puna në platformë" (live numbers, nothing typed).

export const EmploymentTab = ({
  profile,
  onNewContract,
  onEditDuties,
  onCancel,
}: {
  profile: ProfilePayload;
  onNewContract: (kind: ContractKind) => void;
  onEditDuties: () => void;
  onCancel: (target: CancelTarget) => void;
}) => {
  const { employment: e, can } = profile;
  const c = e.contract;
  const banner =
    c?.endsOn && c.daysLeft !== null && c.daysLeft <= e.reminderDays ? c : null;

  return (
    <Box className='flex flex-col gap-5'>
      {banner && (
        <RenewalBanner
          contract={banner}
          canEdit={can.editContract}
          onRenew={() => onNewContract('CONTRACT')}
        />
      )}

      <Box className='flex flex-wrap items-start gap-5'>
        {can.seeContract && (
          <ContractCard
            profile={profile}
            onNewContract={onNewContract}
            onCancel={onCancel}
          />
        )}

        <Box className='flex min-w-0 flex-[1_1_400px] flex-col gap-5'>
          <DutiesCard
            duties={e.duties}
            canEdit={can.editDuties}
            onEdit={onEditDuties}
          />
          <PlatformCard profile={profile} />
        </Box>
      </Box>
    </Box>
  );
};
