import { Box, Text, TextInput } from '@mantine/core';
import type { ReleaseForm } from '../hooks/useReleaseForm';
import { eur, num, percent } from '../model/customsText';
import type { ProductCustomsSettings } from '../model/types';
import { FormCard } from './FormCard';
import SumLines from './SumLines';

interface CustomsCardProps {
  form: ReleaseForm;
  settings: ProductCustomsSettings | undefined;
  /** Amounts in € are for Admin and Financa only. */
  seesAmounts: boolean;
}

interface TransportCardProps {
  form: ReleaseForm;
}

/**
 * Card 3: the customs estimate. The person asking only reads it; Erza
 * fills the DUD number and the payment proof once the request reaches the
 * customs step (on the tracking page).
 */
export const CustomsCard = ({
  form,
  settings,
  seesAmounts,
}: CustomsCardProps) => (
  <FormCard number={3} title='Dogana' tag='Plotëson Erza pas aprovimit'>
    <Box className='grid gap-5 md:grid-cols-2'>
      <Box>
        {seesAmounts && form.sum && settings ? (
          <>
            <SumLines
              lines={[
                {
                  label: `Vlera doganore · ${num(form.values.quantity)} × ${eur(settings.customsValue)}`,
                  value: eur(form.sum.value),
                },
                {
                  label: `Taksa doganore · ${percent(settings.dutyRate)}`,
                  value: eur(form.sum.duty),
                },
                {
                  label: `TVSH · ${percent(settings.vatRate)}`,
                  value: eur(form.sum.vat),
                },
              ]}
              total={{
                label: "Për t'u paguar në doganë",
                value: eur(form.sum.toPay),
              }}
            />
            <Text className='mt-2 text-caption text-secondary'>
              Çmimi dhe normat këtu janë shembull. Vijnë nga kartela e produktit
              dhe i ndryshon vetëm Erza. Agoni dhe raportuesit e terrenit nuk i
              shohin shumat.
            </Text>
          </>
        ) : (
          <Text className='text-sub text-secondary'>
            Taksa doganore dhe TVSH-ja llogariten për sasinë që del. Shumat i
            shohin vetëm Admin dhe Financa.
          </Text>
        )}
      </Box>
      <Box className='flex flex-col gap-3'>
        <TextInput
          label='Nr. i DUD-it'
          placeholder='shkruhet pas pagesës'
          disabled
        />
        <TextInput
          label='Dëshmia e pagesës'
          placeholder='Ngarko PDF ose foto (pas pagesës)'
          disabled
        />
      </Box>
    </Box>
  </FormCard>
);

/**
 * Card 4: transport. Read-only here; Besi fills it at the transport step
 * (on the tracking page).
 */
export const TransportCard = ({ form }: TransportCardProps) => (
  <FormCard number={4} title='Transporti' tag='Plotëson Besi'>
    <Box className='grid gap-3 md:grid-cols-3'>
      <TextInput
        label='Transportuesi'
        placeholder='kompania ose shoferi'
        disabled
      />
      <TextInput
        label='Targa e kamionit'
        placeholder='p.sh. 01-123-AB'
        disabled
      />
      <TextInput label='Telefoni i shoferit' placeholder='+383 …' disabled />
      <TextInput label='Marrja nga dogana' type='date' disabled />
      <TextInput
        label='Kostoja e transportit (€)'
        placeholder='0,00'
        disabled
      />
    </Box>
    <Text className='mt-3 text-caption text-secondary'>
      {form.values.destination === 'site'
        ? `Kostoja e transportit dhe e doganës i ngarkohet projektit: ${form.project?.title ?? 'projekti i zgjedhur'}, faza 3 · Materiali.`
        : 'Kostoja e transportit dhe e doganës mbetet te stoku.'}
    </Text>
  </FormCard>
);
