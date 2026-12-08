import { Box } from '@mantine/core';
import type { ProfilePayload } from '../../api/employeeProfile';
import { LeaveCard, EmploymentCard, PersonalCard, AttentionCard } from '.';

// Board 1, "Përmbledhje": Punësimi dhe kontrata, Të dhënat personale,
// Pushimet dhe mungesat (the ring) and Kërkon vëmendje.

export const OverviewTab = ({ profile }: { profile: ProfilePayload }) => {
  const { can } = profile;
  return (
    <Box className='flex flex-wrap items-start gap-5'>
      <Box className='flex min-w-0 flex-[1.15_1_460px] flex-col gap-5'>
        {can.seeContract && <EmploymentCard profile={profile} />}
        {can.overviewPersonal && profile.personal && (
          <PersonalCard profile={profile} />
        )}
      </Box>
      {(can.overviewAttention || profile.overview?.leave) && (
        <Box className='flex min-w-0 flex-[1_1_400px] flex-col gap-5'>
          {profile.overview?.leave && <LeaveCard profile={profile} />}
          {can.overviewAttention && <AttentionCard profile={profile} />}
        </Box>
      )}
    </Box>
  );
};
