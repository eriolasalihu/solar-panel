import { Box, Button } from '@mantine/core';
import type { ProfilePayload } from '../../api/employeeProfile';
import type { CancelTarget } from '../modals';
import { CardTitle, ProfileCard, TextAction } from '../ui';
import { CertificateRow, EducationRow } from '.';

/** Arsimi dhe kualifikimet, with the certificates that expire (phase 3). */
export const EducationCard = ({
  profile,
  onAddEducation,
  onCancel,
  onAddCertificate,
  onConfirmCertificate,
}: {
  profile: ProfilePayload;
  onAddEducation: () => void;
  onCancel: (target: CancelTarget) => void;
  onAddCertificate: (name?: string) => void;
  onConfirmCertificate: (id: number) => void;
}) => {
  const p = profile.personal!;
  const { can } = profile;
  return (
    <ProfileCard labelledBy='pp-education' className='flex-[1_1_440px] pb-3'>
      <CardTitle
        id='pp-education'
        title='Arsimi dhe kualifikimet'
        className='mb-3.5'
        action={
          (can.editPersonal || can.addCertificate) && (
            <Button
              size='md'
              variant='default'
              onClick={
                can.editPersonal ? onAddEducation : () => onAddCertificate()
              }
            >
              + Shto
            </Button>
          )
        }
      />
      {p.education.length === 0 ? (
        <Box className='rounded-[14px] bg-surface-muted px-[18px] py-4 text-body text-secondary'>
          Ende pa arsim në profil.
        </Box>
      ) : (
        <Box className='flex flex-col gap-2.5'>
          {p.education.map((ed, i) => (
            <EducationRow
              key={ed.id}
              ed={ed}
              first={i === 0}
              diplomaUploaded={p.diplomaUploaded}
              canCancel={can.editPersonal}
              onCancel={onCancel}
            />
          ))}
        </Box>
      )}

      <Box className='mb-1 mt-[22px] flex items-center justify-between gap-3'>
        <Box
          component='h3'
          className='m-0 text-[13px] font-bold text-secondary'
        >
          Certifikata dhe leje, me afat
        </Box>
        {can.editPersonal && can.addCertificate && (
          <TextAction onClick={() => onAddCertificate()}>
            + Certifikatë
          </TextAction>
        )}
      </Box>
      {p.certificates.length === 0 ? (
        <Box className='border-t border-line py-4 text-body text-secondary'>
          Ende pa certifikata.
        </Box>
      ) : (
        p.certificates.map((c) => (
          <CertificateRow
            key={c.id}
            c={c}
            can={can}
            onAddCertificate={onAddCertificate}
            onConfirm={onConfirmCertificate}
            onCancel={onCancel}
          />
        ))
      )}
      <Box
        component='p'
        className='mb-3 mt-1.5 text-[13px] leading-normal text-secondary'
      >
        Aplikacioni lajmëron {p.certReminderDays} ditë para se një certifikatë
        të skadojë.
      </Box>
    </ProfileCard>
  );
};
