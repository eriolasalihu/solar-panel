import { Box, Menu, UnstyledButton } from '@mantine/core';
import type { ContractKind, ProfilePayload } from '../../api/employeeProfile';
import {
  CONTRACT_TYPE_LABEL,
  hoursText,
  longDay,
} from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { CardTitle, Empty, FactRow, ProfileCard } from '../ui';
import { ContractList } from '.';

/** "3 muaj" between the start and the probation's end. */
const probationLength = (from: string, to: string) => {
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  const months = (ty - fy) * 12 + (tm - fm);
  return months > 0 ? `${months} muaj` : null;
};

/** Kontrata: the current contract's facts and its Ndrysho menu. */
export const ContractCard = ({
  profile,
  onNewContract,
  onCancel,
}: {
  profile: ProfilePayload;
  onNewContract: (kind: ContractKind) => void;
  onCancel: (target: CancelTarget) => void;
}) => {
  const { employment: e, can } = profile;
  const c = e.contract;
  return (
    <ProfileCard labelledBy='pu-contract' className='flex-[1.1_1_460px]'>
      <CardTitle
        id='pu-contract'
        title='Kontrata'
        action={
          can.editContract && (
            <Menu position='bottom-end' withinPortal>
              <Menu.Target>
                <UnstyledButton className='inline-flex min-h-[44px] items-center px-3 text-sm font-semibold text-primary-fg hover:text-navy-fg'>
                  Ndrysho
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item onClick={() => onNewContract('CONTRACT')}>
                  Kontratë e re
                </Menu.Item>
                <Menu.Item onClick={() => onNewContract('ANNEX')} disabled={!c}>
                  Aneks i kontratës
                </Menu.Item>
                {c && (
                  <Menu.Item
                    color='danger'
                    onClick={() =>
                      onCancel({
                        what: 'contract',
                        id: c.id,
                        name: c.number ?? 'Kontrata',
                      })
                    }
                  >
                    Anulo kontratën (e gabuar)
                  </Menu.Item>
                )}
              </Menu.Dropdown>
            </Menu>
          )
        }
      />
      {!c ? (
        <Box className='border-t border-line py-4 text-body text-secondary'>
          Ende pa kontratë në profil.
        </Box>
      ) : (
        <>
          <FactRow
            label='Data e fillimit'
            value={longDay(c.startsOn)}
            sub={
              e.since === c.startsOn
                ? e.tenure
                : `në ACE që nga ${longDay(e.since!)}`
            }
          />
          <FactRow
            label='Lloji i kontratës'
            value={c.type ? CONTRACT_TYPE_LABEL[c.type] : <Empty />}
          />
          <FactRow
            label='Numri i kontratës'
            value={c.number ?? <Empty />}
            sub={c.signedOn && `nënshkruar më ${longDay(c.signedOn)}`}
          />
          {c.type !== 'PA_AFAT' && (
            <FactRow
              label='Përfundon më'
              value={c.endsOn ? longDay(c.endsOn) : <Empty />}
            />
          )}
          <FactRow
            label='Puna provuese'
            value={
              c.probationEndsOn ? (
                (probationLength(c.startsOn, c.probationEndsOn) ??
                longDay(c.probationEndsOn))
              ) : (
                <Empty>Pa punë provuese</Empty>
              )
            }
            sub={
              c.probationEndsOn &&
              `${c.probationEndsOn < profile.today ? 'përfundoi' : 'përfundon'} më ${longDay(c.probationEndsOn)}`
            }
          />
          <FactRow
            label='Orari'
            value={hoursText(c.hoursPerWeek) ?? <Empty />}
          />
          <FactRow label='Vendi i punës' value={c.workplace ?? <Empty />} />
          <FactRow
            label='Afati i njoftimit'
            value={c.noticeDays !== null ? `${c.noticeDays} ditë` : <Empty />}
            last
          />
        </>
      )}

      {e.contracts.length > 0 && (
        <ContractList
          rows={e.contracts}
          canEdit={can.editContract}
          onCancel={onCancel}
        />
      )}
    </ProfileCard>
  );
};
