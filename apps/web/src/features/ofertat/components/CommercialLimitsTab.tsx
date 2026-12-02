import { Box, Button, Select, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { Callout, LoadState, Panel } from '@/components/common';
import { getApiErrorMessage } from '@/utils';
import type { LimitsView } from '../api/ofertat';
import { useOfertatLimits, useSaveLimits } from '../queries';
import { fmtEur } from '../shared/ofertat-format';
import { useLimitDraft } from './limitDraft';
import {
  fmtWhen,
  LimitRowView,
  ReasonModal,
  Table,
  TD,
  TR,
} from '@/features/ofertat/components';

/** "Kufijtë e rojës › Çmimi, fitimi dhe miratimi" (8.8, Kufijte.dc.html). */
const CommercialLimitsTab = () => {
  const q = useOfertatLimits();
  return (
    <LoadState
      loading={q.isPending}
      error={q.isError ? getApiErrorMessage(q.error) : null}
      empty={null}
    >
      {q.data && <Commercial view={q.data} />}
    </LoadState>
  );
};

const eurText = (cents: number) => String(Math.round(cents / 100));
const centsOf = (text: string) =>
  Math.round(Number(text.replace(/[^\d]/g, '') || '0') * 100);

const Commercial = ({ view }: { view: LimitsView }) => {
  const rows = view.rows.filter((r) => r.tab === 'commercial');
  const draft = useLimitDraft(view.rows, view.settings, view.effectLabels);
  const save = useSaveLimits();
  const [asking, setAsking] = useState(false);
  const canEdit = view.can.editCommercial;
  const level1 = draft.setting('level1AboveCents');
  const level2 = draft.setting('level2AboveCents');
  const last = view.changes[0];

  return (
    <Box className='flex flex-col gap-5'>
      <Callout tone='warning'>
        Vlerat janë shembull. Kufijtë e vërtetë i vendosin pronarët. Një fushë e
        lënë bosh nuk kontrollohet.
      </Callout>

      <Panel
        title='Kufijtë e çmimit dhe fitimit'
        description='Një vlerë për projektet në kulm dhe një për ato në tokë. Pasoja tregon çfarë ndodh kur oferta del jashtë kufirit.'
        footer={
          canEdit ? (
            <Box className='flex flex-wrap items-center gap-3'>
              <Button disabled={!draft.dirty} onClick={() => setAsking(true)}>
                Ruaj kufijtë
              </Button>
              <Button
                variant='default'
                disabled={!draft.dirty}
                onClick={draft.reset}
              >
                Anulo ndryshimet
              </Button>
              <Text className='text-caption text-secondary'>
                Çdo ndryshim kërkon arsye dhe shkruhet te Gjurmët.
              </Text>
            </Box>
          ) : (
            <Text className='text-caption text-secondary'>
              Këta kufij i ndryshojnë pronarët. Ju i shihni vetëm.
            </Text>
          )
        }
      >
        <Table
          head={['Rregulli', 'Kulm', 'Tokë', 'Pasoja', 'Aktiv']}
          minWidth={820}
        >
          {rows.map((r) => (
            <LimitRowView
              key={r.key}
              row={r}
              draft={draft}
              canEdit={canEdit}
              canBlock={view.can.editBlocking}
              effectLabels={view.effectLabels}
              columns='types'
            />
          ))}
          <tr className={TR}>
            <td className={TD}>
              <Text className='text-sub font-semibold text-default'>
                Kosto e vlerësuar në ofertë
              </Text>
            </td>
            <td className={TD} colSpan={2}>
              <Text className='text-sub text-secondary'>
                Një rresht me kosto «vlerësim»
              </Text>
            </td>
            <td className={TD}>
              <Select
                size='sm'
                aria-label='Kosto e vlerësuar në ofertë, pasoja'
                data={[
                  { value: 'none', label: 'Pa vërejtje' },
                  { value: 'warn', label: 'Vetëm vërejtje' },
                ]}
                value={draft.setting('estimateEffect')}
                allowDeselect={false}
                disabled={!canEdit}
                onChange={(v) =>
                  v &&
                  draft.updateSetting('estimateEffect', v as 'none' | 'warn')
                }
                styles={{ root: { width: 170 } }}
              />
            </td>
            <td className={TD} />
          </tr>
          <tr className={TR}>
            <td className={TD}>
              <Text className='text-sub font-semibold text-default'>
                Marzha standarde
              </Text>
              <Text className='text-caption text-secondary'>
                Çmimi standard i ofertës së re
              </Text>
            </td>
            <td className={TD} colSpan={2}>
              <TextInput
                size='sm'
                aria-label='Marzha standarde'
                inputMode='decimal'
                value={String(draft.setting('standardMarginBp') / 100)}
                disabled={!canEdit}
                onChange={(e) => {
                  const v = Number(e.currentTarget.value.replace(',', '.'));
                  if (Number.isFinite(v)) {
                    draft.updateSetting(
                      'standardMarginBp',
                      Math.round(v * 100),
                    );
                  }
                }}
                rightSection={
                  <Text className='text-caption text-secondary'>%</Text>
                }
                styles={{ root: { width: 88 } }}
              />
            </td>
            <td className={TD} />
            <td className={TD} />
          </tr>
        </Table>
      </Panel>

      <Box className='grid gap-5 lg:grid-cols-2'>
        <Panel
          title='Kush çka sheh dhe bën'
          description='Shembull sipas roleve të sotme. E vendosin pronarët.'
        >
          <Table
            head={[
              'Roli',
              'Sheh koston',
              'Përgatit ofertë',
              'Miraton',
              'Ndryshon kufijtë',
            ]}
            minWidth={520}
          >
            {view.roles.map((r) => (
              <tr key={r.access} className={TR}>
                <td className={TD}>
                  <Text className='text-sub font-semibold'>{r.label}</Text>
                </td>
                <td className={TD}>{r.seesCost}</td>
                <td className={TD}>{r.prepares}</td>
                <td className={TD}>{r.approves}</td>
                <td className={TD}>{r.changesLimits}</td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel
          title='Shkallët e miratimit'
          description='Roja e zgjedh shkallën vetë, sipas rezultatit dhe vlerës së ofertës.'
        >
          <Box className='flex flex-col gap-3'>
            {[
              [
                'Shkalla 0 · Pa miratim',
                `Të gjitha kontrollet kalojnë dhe vlera është deri ${fmtEur(level1, 0)}.`,
                'Inxhinieri kryesor e krijon PDF-në',
              ],
              [
                'Shkalla 1 · Një pronar',
                `Një kontroll dështon ose mungon, ose vlera kalon ${fmtEur(level1, 0)}.`,
                'Njëri nga pronarët, i pari që vendos',
              ],
              [
                'Shkalla 2 · Të dy pronarët',
                `Marzha është nën dysheme, ose vlera kalon ${fmtEur(level2, 0)}.`,
                'Të dy pronarët',
              ],
              [
                'Bllokim',
                'Dështon një kontroll teknik që bllokon.',
                'Askush nuk miraton. Projekti rregullohet.',
              ],
            ].map(([t, d, who]) => (
              <Box key={t} className='rounded-tile bg-surface-muted px-4 py-3'>
                <Text className='text-sub font-semibold text-default'>{t}</Text>
                <Text className='text-sub text-secondary'>{d}</Text>
                <Text className='text-caption text-secondary'>{who}</Text>
              </Box>
            ))}
            <Box className='grid gap-3 sm:grid-cols-3'>
              <TextInput
                size='sm'
                label='Vlera pa pronar, deri €'
                inputMode='numeric'
                value={eurText(level1)}
                disabled={!canEdit}
                onChange={(e) =>
                  draft.updateSetting(
                    'level1AboveCents',
                    centsOf(e.currentTarget.value),
                  )
                }
              />
              <TextInput
                size='sm'
                label='Të dy pronarët, mbi €'
                inputMode='numeric'
                value={eurText(level2)}
                disabled={!canEdit}
                onChange={(e) =>
                  draft.updateSetting(
                    'level2AboveCents',
                    centsOf(e.currentTarget.value),
                  )
                }
              />
              <TextInput
                size='sm'
                label='Afati i përgjigjes, ditë pune'
                inputMode='numeric'
                value={String(draft.setting('answerWorkingDays'))}
                disabled={!canEdit}
                onChange={(e) =>
                  draft.updateSetting(
                    'answerWorkingDays',
                    Number(e.currentTarget.value.replace(/\D/g, '') || '0'),
                  )
                }
              />
            </Box>
            <ul className='m-0 list-disc space-y-1 pl-5 text-sub text-secondary'>
              <li>Kur një pronar mungon: vendos pronari tjetër.</li>
              <li>Autori nuk e miraton ofertën e vet. Ky rregull nuk fiket.</li>
              <li>Arsyeja është e detyrueshme për çdo përjashtim.</li>
              <li>Pas afatit, kujtesë në përmbledhjen e mëngjesit.</li>
            </ul>
          </Box>
        </Panel>

        <Panel title='Si zbatohen ndryshimet'>
          <ul className='m-0 list-disc space-y-1 pl-5 text-sub text-secondary'>
            <li>Kufijtë e rinj vlejnë për ofertat dhe versionet e reja.</li>
            <li>Ofertat e miratuara i mbajnë kufijtë e ditës së miratimit.</li>
            <li>Draftet kontrollohen përsëri me kufijtë e rinj.</li>
          </ul>
        </Panel>

        <Panel title='Ndryshimi i fundit'>
          {last ? (
            <Box>
              <Text className='text-caption text-secondary'>
                {last.by} · {fmtWhen(last.at)}
              </Text>
              <Text className='mt-1 text-sub text-default'>{last.text}</Text>
              <Text className='mt-1 text-sub italic text-secondary'>
                «{last.reason}»
              </Text>
            </Box>
          ) : (
            <Text className='text-sub text-secondary'>
              Ende asnjë ndryshim.
            </Text>
          )}
        </Panel>
      </Box>

      <ReasonModal
        opened={asking}
        onClose={() => setAsking(false)}
        title='Ruaj kufijtë'
        lines={draft.lines}
        loading={save.isPending}
        onSave={(reason) =>
          save.mutate(
            { reason, rules: draft.rules, settings: draft.settings },
            {
              onSuccess: () => {
                setAsking(false);
                draft.reset();
              },
            },
          )
        }
      />
    </Box>
  );
};

export default CommercialLimitsTab;
