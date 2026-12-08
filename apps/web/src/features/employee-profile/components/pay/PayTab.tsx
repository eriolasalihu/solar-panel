import { Box, Button, Skeleton } from '@mantine/core';
import { IconEye, IconEyeOff, IconLock } from '@tabler/icons-react';
import { useState } from 'react';
import { Callout, cx } from '@/components/common';
import type { PayPayload, ProfilePayload } from '../../api/employeeProfile';
import { usePay, usePayAmounts } from '../../queries';
import { longDay, shortDay } from '../../shared/profileText';
import type { CancelTarget } from '../modals';
import { CardTitle, ProfileCard } from '../ui';
import { cancelledText, money, METHOD_LABEL } from './payText';
import { PayEmptyLine, PayLine } from '.';

// Board 5, "Paga dhe bonuset". Rule A-4: the tab opens hidden, for owners
// too. The first answer from the server carries no amount at all; "Shfaq"
// fetches them, and leaving the tab forgets them (nothing is cached).

export const PayTab = ({
  profile,
  onSalary,
  onBonus,
  onDetails,
  onCancel,
}: {
  profile: ProfilePayload;
  onSalary: () => void;
  onBonus: () => void;
  onDetails: (pay: PayPayload) => void;
  onCancel: (target: CancelTarget) => void;
}) => {
  const id = profile.header.id;
  const { can } = profile;
  const [shown, setShown] = useState(false);
  const base = usePay(id);
  const amounts = usePayAmounts(id, shown);
  // While the amounts load, the hidden view stays.
  const open = shown && Boolean(amounts.data);
  const pay = open ? amounts.data! : base.data;

  if (base.isLoading) return <Skeleton height={420} radius='lg' />;
  if (base.isError || !pay) {
    return (
      <Callout tone='danger' role='alert' title='Paga nuk u hap'>
        Kontrolloni internetin dhe rifreskoni faqen.
      </Callout>
    );
  }

  const d = pay.details;
  const since = pay.current.fromOn
    ? `Që nga ${longDay(pay.current.fromOn)}`
    : pay.current.fromFinance
      ? 'Siç është te Financa → Pagat'
      : 'Ende pa pagë të shënuar';

  return (
    <Box className='flex flex-col gap-5'>
      <Box
        component='section'
        aria-label='Paga e marrë vesh'
        className='flex flex-wrap items-center gap-x-10 gap-y-5 rounded-card-sm bg-navy px-7 py-[26px] text-on-navy'
      >
        <Box className='flex-[1_1_300px]'>
          <Box className='inline-flex items-center gap-2 text-sub font-semibold'>
            <IconLock size={15} stroke={2} aria-hidden />
            {pay.audience}
          </Box>
          <Box className='mt-2.5 flex items-baseline gap-3'>
            <Box
              component='span'
              aria-live='polite'
              className={cx(
                'text-[44px] font-bold leading-none tracking-tight text-on-navy',
                !open && 'tracking-[0.12em]',
              )}
            >
              {pay.current.hasSalary
                ? money(pay.current.grossCents, open)
                : '—'}
            </Box>
            <Box component='span' className='text-[15px]'>
              bruto në muaj
            </Box>
          </Box>
          <Box className='mt-2 text-sm'>{since}</Box>
        </Box>
        <Box className='flex flex-col gap-2 text-sm'>
          {d.method || d.accountMasked ? (
            <span>
              {d.method ? METHOD_LABEL[d.method] : 'Mënyra e pagesës'}
              {d.bank && ` · ${d.bank}`}
              {d.accountMasked && (
                <>
                  {' · llogaria '}
                  <b className='text-on-navy'>{d.accountMasked}</b>
                </>
              )}
            </span>
          ) : (
            <span>Mënyra e pagesës: pa plotësuar</span>
          )}
          <span>
            Pensioni:{' '}
            <b className='text-on-navy'>{d.pensionText ?? 'pa plotësuar'}</b>
          </span>
          {can.editPay && (
            <button
              type='button'
              onClick={() => onDetails(pay)}
              className='w-fit cursor-pointer border-0 bg-transparent p-0 text-left text-sm font-semibold text-on-navy underline underline-offset-2'
            >
              Ndrysho mënyrën e pagesës
            </button>
          )}
        </Box>
        <button
          type='button'
          onClick={() => setShown((s) => !s)}
          aria-pressed={open}
          aria-busy={shown && amounts.isFetching && !amounts.data}
          className='inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-solid border-on-navy bg-transparent px-[18px] text-sm font-semibold text-on-navy hover:bg-navy-hover'
        >
          {open ? (
            <IconEyeOff size={17} stroke={1.8} aria-hidden />
          ) : (
            <IconEye size={17} stroke={1.8} aria-hidden />
          )}
          {open ? 'Fshih' : 'Shfaq'}
        </button>
      </Box>
      {shown && amounts.isError && (
        <Callout tone='danger' role='alert'>
          Shumat nuk u hapën. Provoni përsëri.
        </Callout>
      )}

      <Box className='flex flex-wrap items-start gap-5'>
        <ProfileCard labelledBy='pay-changes' className='flex-[1_1_440px] pb-3'>
          <CardTitle
            id='pay-changes'
            title='Ndryshimet e pagës'
            className='mb-2.5 min-h-[44px]'
            action={
              can.editPay && (
                <Button size='md' variant='default' onClick={onSalary}>
                  + Ndrysho pagën
                </Button>
              )
            }
          />
          {pay.changes.length === 0 ? (
            <PayEmptyLine>
              {pay.current.fromFinance
                ? 'Paga vjen nga Financa → Pagat. Ndryshimi i parë këtu fillon historikun.'
                : 'Ende pa ndryshime.'}
            </PayEmptyLine>
          ) : (
            pay.changes.map((c) => (
              <PayLine
                key={`s${c.id}`}
                date={shortDay(c.fromOn)}
                cancelled={Boolean(c.cancelled)}
                amount={
                  c.firstRow || c.cancelled
                    ? money(c.grossCents, open)
                    : `${money(c.previousCents, open)} → ${money(c.grossCents, open)}`
                }
                why={[
                  c.reason ?? (c.firstRow ? 'Paga fillestare' : null),
                  c.approvedBy && `aprovoi ${c.approvedBy}`,
                  c.annex && 'aneksi i ngarkuar',
                  c.upcoming && 'fillon më vonë',
                  cancelledText(c.cancelled),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onCancel={
                  can.editPay && !c.cancelled
                    ? () =>
                        onCancel({
                          what: 'salary',
                          id: c.id,
                          name: `Paga nga ${shortDay(c.fromOn)}`,
                        })
                    : undefined
                }
              />
            ))
          )}
        </ProfileCard>

        <ProfileCard labelledBy='pay-bonuses' className='flex-[1_1_440px] pb-3'>
          <CardTitle
            id='pay-bonuses'
            title='Bonuset'
            className='mb-2.5 min-h-[44px]'
            action={
              can.editPay && (
                <Button size='md' variant='default' onClick={onBonus}>
                  + Shto bonus
                </Button>
              )
            }
          />
          {pay.bonuses.length === 0 ? (
            <PayEmptyLine>Ende pa bonuse.</PayEmptyLine>
          ) : (
            pay.bonuses.map((b) => (
              <PayLine
                key={`b${b.id}`}
                date={shortDay(b.paidOn)}
                cancelled={Boolean(b.cancelled)}
                amount={money(b.amountCents, open)}
                why={[
                  b.reason,
                  b.approvedBy && `aprovoi ${b.approvedBy}`,
                  cancelledText(b.cancelled),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onCancel={
                  can.editPay && !b.cancelled
                    ? () =>
                        onCancel({
                          what: 'bonus',
                          id: b.id,
                          name: `Bonusi i ${shortDay(b.paidOn)}`,
                        })
                    : undefined
                }
              />
            ))
          )}
        </ProfileCard>
      </Box>

      <Box
        component='p'
        className='m-0 rounded-xl bg-surface-sunken px-[18px] py-3.5 text-sub leading-normal text-secondary'
      >
        Paga neto dhe lista e pagave bëhen në Pro-Data nga Erza. Këtu mbahet
        vetëm çka është marrë vesh, me datë dhe me emrin e atij që e aprovoi.
        Asgjë nuk fshihet: çdo ndryshim është një rresht i ri.
      </Box>
    </Box>
  );
};
