import { ConfirmModal } from '@/components/common';
import type {
  Absence,
  ContractKind,
  EmployeeDocKind,
  LeavePayload,
  PayPayload,
  ProfilePayload,
  ProfilePerson,
} from '../api/employeeProfile';
import { useLeave, useRejoin } from '../queries';
import {
  AbsenceModal,
  AbsenceSheet,
  EntitlementModal,
  HolidaysSheet,
  SickModal,
} from './leave';
import {
  AuditSheet,
  ContractModal,
  DutiesModal,
  EducationModal,
  HeaderModal,
  LeaveModal,
  PersonalModal,
  UploadModal,
} from './modals';
import {
  BonusModal,
  CertificateModal,
  PayDetailsModal,
  SalaryModal,
} from './pay';

// Every dialog of the profile page, one at a time. Each is mounted only
// while open, so it opens with the current values.

export type ProfileDialog =
  | { kind: 'header' }
  | { kind: 'leave' }
  | { kind: 'rejoin' }
  | { kind: 'personal' }
  | { kind: 'education' }
  | { kind: 'contract'; contractKind: ContractKind }
  | { kind: 'duties' }
  | { kind: 'upload'; docKind?: EmployeeDocKind }
  | { kind: 'history' }
  | { kind: 'absence'; fromOn: string | null }
  | { kind: 'sick' }
  | { kind: 'absenceDetail'; absence: Absence; leave: LeavePayload }
  | { kind: 'entitlement'; leave: LeavePayload }
  | { kind: 'holidays'; year: number }
  | { kind: 'salary' }
  | { kind: 'bonus' }
  | { kind: 'payDetails'; pay: PayPayload }
  | { kind: 'certificate'; name?: string }
  | null;

export const ProfileDialogs = ({
  profile,
  people,
  dialog,
  onClose: close,
}: {
  profile: ProfilePayload;
  people: ProfilePerson[];
  dialog: ProfileDialog;
  onClose: () => void;
}) => {
  const id = profile.header.id;
  const rejoin = useRejoin(id);
  // The dialog's "i mbeten N ditë" and the sick counter: this year's leave.
  const canLeave = profile.can.decideLeave || profile.can.askLeave;
  const { data: leaveNow } = useLeave(
    id,
    undefined,
    canLeave && dialog?.kind === 'absence',
  );

  return (
    <>
      {dialog?.kind === 'header' && (
        <HeaderModal opened onClose={close} profile={profile} people={people} />
      )}
      {dialog?.kind === 'leave' && (
        <LeaveModal
          opened
          onClose={close}
          employeeId={id}
          fullName={profile.header.fullName}
          today={profile.today}
        />
      )}
      {dialog?.kind === 'personal' && (
        <PersonalModal opened onClose={close} profile={profile} />
      )}
      {dialog?.kind === 'education' && (
        <EducationModal opened onClose={close} employeeId={id} />
      )}
      {dialog?.kind === 'contract' && (
        <ContractModal
          opened
          onClose={close}
          profile={profile}
          kind={dialog.contractKind}
        />
      )}
      {dialog?.kind === 'duties' && (
        <DutiesModal
          opened
          onClose={close}
          employeeId={id}
          duties={profile.employment.duties}
        />
      )}
      {dialog?.kind === 'upload' && (
        <UploadModal
          opened
          onClose={close}
          employeeId={id}
          kinds={profile.can.documentKinds}
          kind={dialog.docKind}
        />
      )}
      {dialog?.kind === 'absence' && (
        <AbsenceModal
          opened
          onClose={close}
          person={{
            id,
            fullName: profile.header.fullName,
            role: profile.header.role,
          }}
          asOwner={profile.can.decideLeave}
          fromOn={dialog.fromOn ?? profile.today}
          leave={leaveNow}
          people={people}
        />
      )}
      {dialog?.kind === 'sick' && (
        <SickModal
          opened
          onClose={close}
          employeeId={id}
          today={profile.today}
        />
      )}
      {dialog?.kind === 'absenceDetail' && (
        <AbsenceSheet
          absence={dialog.absence}
          leave={dialog.leave}
          onClose={close}
        />
      )}
      {dialog?.kind === 'entitlement' && (
        <EntitlementModal
          opened
          onClose={close}
          employeeId={id}
          leave={dialog.leave}
        />
      )}
      {dialog?.kind === 'salary' && (
        <SalaryModal
          opened
          onClose={close}
          employeeId={id}
          today={profile.today}
        />
      )}
      {dialog?.kind === 'bonus' && (
        <BonusModal
          opened
          onClose={close}
          employeeId={id}
          today={profile.today}
        />
      )}
      {dialog?.kind === 'payDetails' && (
        <PayDetailsModal
          opened
          onClose={close}
          employeeId={id}
          pay={dialog.pay}
        />
      )}
      {dialog?.kind === 'certificate' && (
        <CertificateModal
          opened
          onClose={close}
          employeeId={id}
          asOwner={profile.can.confirmCertificate}
          name={dialog.name}
        />
      )}
      {dialog?.kind === 'holidays' && (
        <HolidaysSheet opened onClose={close} year={dialog.year} />
      )}
      <AuditSheet
        opened={dialog?.kind === 'history'}
        onClose={close}
        employeeId={id}
      />
      <ConfirmModal
        opened={dialog?.kind === 'rejoin'}
        title='Kthe në Aktiv'
        message={`${profile.header.fullName} kthehet në listën e aktivëve.`}
        submitLabel='Kthe në Aktiv'
        tone='primary'
        loading={rejoin.isPending}
        onClose={close}
        onConfirm={() => rejoin.mutate(undefined, { onSuccess: close })}
      />
    </>
  );
};
