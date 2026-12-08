import { Box } from '@mantine/core';
import { IconPhone } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import type { ProfilePayload } from '../../api/employeeProfile';
import { age, longDay } from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { CardTitle, Empty, FactRow, ProfileCard, TextAction } from '../ui';
import { EducationCard } from '.';

// Board 2, "Profili personal", with the certificates (phase 3). The
// "Ndihma e parë" certificate is not built at all (Eriola, 8 Dec 2026).

export const PersonalTab = ({
  profile,
  onEdit,
  onAddEducation,
  onCancel,
  onAddCertificate,
  onConfirmCertificate,
}: {
  profile: ProfilePayload;
  onEdit: () => void;
  onAddEducation: () => void;
  onCancel: (target: CancelTarget) => void;
  /** With a name: "Ngarko të renë" for that certificate. */
  onAddCertificate: (name?: string) => void;
  onConfirmCertificate: (id: number) => void;
}) => {
  const p = profile.personal!;
  const { can } = profile;
  const canEdit = can.editPersonal || can.editOwnContacts;
  const e = p.emergency;
  return (
    <Box className='flex flex-wrap items-start gap-5'>
      <Box className='flex min-w-0 flex-[1.1_1_460px] flex-col gap-5'>
        <ProfileCard labelledBy='pp-data'>
          <CardTitle
            id='pp-data'
            title='Të dhënat personale'
            action={
              canEdit && <TextAction onClick={onEdit}>Ndrysho</TextAction>
            }
          />
          <FactRow
            label='Emri dhe mbiemri'
            value={p.legalName ?? profile.header.fullName}
          />
          <FactRow
            label='Datëlindja'
            value={p.bornOn ? longDay(p.bornOn) : <Empty />}
            sub={p.bornOn && `${age(p.bornOn, profile.today)} vjeç`}
          />
          <FactRow
            label='Numri personal'
            value={p.personalNoMasked ?? <Empty />}
            sub={p.personalNoMasked && 'i fshehur'}
          />
          <FactRow label='Adresa' value={p.address ?? <Empty />} />
          <FactRow
            label='Telefoni privat'
            value={p.privatePhone ?? <Empty />}
          />
          <FactRow
            label='Email privat'
            value={p.privateEmail ?? <Empty />}
            last
          />
        </ProfileCard>

        <ProfileCard labelledBy='pp-emergency'>
          <CardTitle
            id='pp-emergency'
            title='Kontakti në rast emergjence'
            className='mb-3.5'
            action={
              canEdit && <TextAction onClick={onEdit}>Ndrysho</TextAction>
            }
          />
          {e.name || e.phone ? (
            <Box className='flex flex-wrap items-center gap-3.5 rounded-[14px] bg-surface-muted px-[18px] py-4'>
              <Box
                component='span'
                aria-hidden
                className={cx(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                  TONE_CLASSES.danger,
                )}
              >
                <IconPhone size={20} stroke={1.8} />
              </Box>
              <Box
                component='span'
                className='flex flex-[1_1_180px] flex-col gap-[3px]'
              >
                <Box component='span' className='text-[15px] font-bold'>
                  {e.name ?? <Empty />}
                </Box>
                {e.relation && (
                  <Box
                    component='span'
                    className='text-sub capitalize text-secondary'
                  >
                    {e.relation}
                  </Box>
                )}
              </Box>
              {e.phone && (
                <a
                  href={`tel:${e.phone.replace(/\s+/g, '')}`}
                  className='text-base font-bold text-default no-underline'
                >
                  {e.phone}
                </a>
              )}
            </Box>
          ) : (
            <Box className='rounded-[14px] bg-surface-muted px-[18px] py-4 text-body text-secondary'>
              Ende pa kontakt emergjent.
            </Box>
          )}
          <Box
            component='p'
            className='mb-0 mt-3 text-[13px] leading-normal text-secondary'
          >
            Një numër që pronari e thërret kur diçka ndodh në terren. Punonjësi
            e mban vetë të saktë.
          </Box>
        </ProfileCard>
      </Box>

      <EducationCard
        profile={profile}
        onAddEducation={onAddEducation}
        onCancel={onCancel}
        onAddCertificate={onAddCertificate}
        onConfirmCertificate={onConfirmCertificate}
      />
    </Box>
  );
};
