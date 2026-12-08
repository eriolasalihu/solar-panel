import { Box, Skeleton } from '@mantine/core';
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Callout } from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import type { ContractKind } from '../api/employeeProfile';
import {
  CancelModal,
  DocumentsTab,
  EmploymentTab,
  LeaveTab,
  OverviewTab,
  PayTab,
  PersonalTab,
  ProfileCrumbs,
  ProfileHeader,
  ProfileDialogs,
  type CancelTarget,
  type ProfileDialog,
} from '../components';
import {
  useConfirmCertificate,
  useEmployeeProfile,
  useEmployeeProfileMe,
  useProfilePeople,
} from '../queries';
import { PROFILE_TAB_PATHS, profilePath, type ProfileTabKey } from '../routes';

// Profili i punonjësit (docs/profili/PROFILI-SPEC.md), phases 1–3:
// /company/:personId (Përmbledhje) and /company/:personId/:tab. The server
// decides what this login may see; a tab it may not see is not drawn, and
// its address falls back to the first tab it may.

const tabFromPath = (segment: string | undefined): ProfileTabKey | null => {
  if (!segment) return 'permbledhje';
  const found = (Object.keys(PROFILE_TAB_PATHS) as ProfileTabKey[]).find(
    (k) => PROFILE_TAB_PATHS[k] === segment,
  );
  return found ?? null;
};

const EmployeeProfilePage = () => {
  const params = useParams();
  const personId = Number(params.personId);
  const tab = tabFromPath(params.tab);
  const { on, isPending: mePending } = useEmployeeProfileMe();
  const {
    data: profile,
    isLoading,
    isError,
    error,
  } = useEmployeeProfile(personId, on);
  const { data: people = [] } = useProfilePeople(on);
  const confirmCertificate = useConfirmCertificate();
  const [dialog, setDialog] = useState<ProfileDialog>(null);
  const [cancelling, setCancelling] = useState<CancelTarget | null>(null);
  const close = () => setDialog(null);

  // Flag off: the page does not exist, Struktura stays as it was.
  if (!mePending && !on) return <Navigate to={ROUTE_PATHS.COMPANY} replace />;
  if (!Number.isInteger(personId) || personId <= 0 || !tab) {
    return <Navigate to={ROUTE_PATHS.COMPANY} replace />;
  }

  if (mePending || isLoading) {
    return (
      <Box className='flex flex-col gap-5'>
        <Skeleton height={20} width={260} />
        <Skeleton height={240} radius='lg' />
        <Box className='grid gap-5 lg:grid-cols-2'>
          <Skeleton height={320} radius='lg' />
          <Skeleton height={320} radius='lg' />
        </Box>
      </Box>
    );
  }

  if (isError || !profile) {
    const status = (error as { response?: { status?: number } } | null)
      ?.response?.status;
    return (
      <Callout tone='danger' role='alert' title='Profili nuk u hap'>
        {status === 404
          ? 'Ky person nuk u gjet. Kthehuni te Struktura e kompanisë.'
          : status === 403
            ? 'Nuk keni të drejtë ta shihni këtë profil.'
            : 'Kontrolloni që nestjs-api është në punë, pastaj rifreskoni.'}
      </Callout>
    );
  }

  // A tab this login may not see: the first one it may.
  if (!profile.can.tabs.includes(tab)) {
    const first = profile.can.tabs[0] ?? 'punesimi';
    return <Navigate to={profilePath(personId, first)} replace />;
  }

  const id = profile.header.id;
  const openContract = (contractKind: ContractKind) =>
    setDialog({ kind: 'contract', contractKind });

  return (
    <Box className='flex max-w-[1320px] flex-col gap-5'>
      <ProfileCrumbs name={profile.header.fullName} />
      <ProfileHeader
        profile={profile}
        people={people}
        tab={tab}
        onEdit={() => setDialog({ kind: 'header' })}
        onLeave={() => setDialog({ kind: 'leave' })}
        onRejoin={() => setDialog({ kind: 'rejoin' })}
        onHistory={() => setDialog({ kind: 'history' })}
        onAbsence={() => setDialog({ kind: 'absence', fromOn: null })}
        onSick={() => setDialog({ kind: 'sick' })}
      />

      {tab === 'permbledhje' && <OverviewTab profile={profile} />}
      {tab === 'personal' && profile.personal && (
        <PersonalTab
          profile={profile}
          onEdit={() => setDialog({ kind: 'personal' })}
          onAddEducation={() => setDialog({ kind: 'education' })}
          onCancel={setCancelling}
          onAddCertificate={(name) => setDialog({ kind: 'certificate', name })}
          onConfirmCertificate={(certificateId) =>
            confirmCertificate.mutate(certificateId)
          }
        />
      )}
      {tab === 'punesimi' && (
        <EmploymentTab
          profile={profile}
          onNewContract={openContract}
          onEditDuties={() => setDialog({ kind: 'duties' })}
          onCancel={setCancelling}
        />
      )}
      {tab === 'pushimet' && profile.can.seeLeave && (
        <LeaveTab
          employeeId={id}
          onAdd={
            profile.header.status === 'LARGUAR'
              ? null
              : (fromOn) => setDialog({ kind: 'absence', fromOn })
          }
          onAbsence={(absence, leave) =>
            setDialog({ kind: 'absenceDetail', absence, leave })
          }
          onEntitlement={(leave) => setDialog({ kind: 'entitlement', leave })}
          onHolidays={(year) => setDialog({ kind: 'holidays', year })}
        />
      )}
      {tab === 'paga' && profile.can.seePay && (
        <PayTab
          profile={profile}
          onSalary={() => setDialog({ kind: 'salary' })}
          onBonus={() => setDialog({ kind: 'bonus' })}
          onDetails={(pay) => setDialog({ kind: 'payDetails', pay })}
          onCancel={setCancelling}
        />
      )}
      {tab === 'dokumentet' && profile.documents && (
        <DocumentsTab
          profile={profile}
          onUpload={(docKind) => setDialog({ kind: 'upload', docKind })}
          onHistory={() => setDialog({ kind: 'history' })}
          onCancel={setCancelling}
          onNewContract={() => openContract('CONTRACT')}
        />
      )}

      <ProfileDialogs
        profile={profile}
        people={people}
        dialog={dialog}
        onClose={close}
      />
      <CancelModal target={cancelling} onClose={() => setCancelling(null)} />
    </Box>
  );
};

export default EmployeeProfilePage;
