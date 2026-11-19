import { Button, Modal, NumberInput } from '@mantine/core';
import { IconPlayerPlay } from '@tabler/icons-react';
import { useState } from 'react';
import { formatQty } from '@/features/terreni/format';
import {
  fieldLabelAt,
  fieldName,
  type InstantiateInput,
  spreadStrings,
} from '@/features/terreni/shared';
import { Banner, Tag } from '@/features/terreni/components';

const MAX_FIELDS = 26;

const whole = (value: string | number, min: number) => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min;
};

/**
 * "Fillo fazat e punës" for a roof project: the roof's fields (Fusha A,
 * B, …) with their strings, the inverters and the panels of one string.
 * The fields and strings of the Harta are generated from these; panele,
 * stringje and fusha follow from them, U-profila and kanale metalike are
 * typed in (they come from the material list, phase 5.4).
 */
const RoofStartModal = ({
  opened,
  onClose,
  onSubmit,
  loading,
}: {
  opened: boolean;
  onClose: () => void;
  onSubmit: (input: InstantiateInput) => void;
  loading: boolean;
}) => {
  const [strings, setStrings] = useState<number[]>([19, 19, 19]);
  const [inverters, setInverters] = useState(5);
  const [panelsPerString, setPanelsPerString] = useState(18);
  const [uprofila, setUprofila] = useState<number | ''>('');
  const [trays, setTrays] = useState<number | ''>('');

  const totalStrings = strings.reduce((n, s) => n + s, 0);
  const panels = totalStrings * panelsPerString;
  const perInverter = spreadStrings(totalStrings, inverters);
  const uprofilaValue = uprofila === '' ? panels * 2 : uprofila;

  const setFieldCount = (count: number) =>
    setStrings((prev) =>
      Array.from(
        { length: count },
        (_, i) => prev[i] ?? prev[prev.length - 1] ?? 1,
      ),
    );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Fillo fazat e punës në kulm'
      size='lg'
    >
      <div className='flex flex-col gap-4'>
        <Banner tone='info'>
          Nga këto numra krijohen fushat e kulmit dhe stringjet e hartës.
          Stringjet emërtohen sipas inverterit (INV1-S03) dhe emri nuk ndryshon
          më. Numrat dalin nga situacioni (faza 5.2) dhe lista e materialeve
          (faza 5.4). <Tag kind='prop' />
        </Banner>

        <div className='grid gap-3 sm:grid-cols-3'>
          <NumberInput
            label='Fusha të kulmit'
            value={strings.length}
            onChange={(v) => setFieldCount(Math.min(MAX_FIELDS, whole(v, 1)))}
            min={1}
            max={MAX_FIELDS}
            allowDecimal={false}
            allowNegative={false}
          />
          <NumberInput
            label='Inverterë'
            value={inverters}
            onChange={(v) => setInverters(whole(v, 1))}
            min={1}
            max={200}
            allowDecimal={false}
            allowNegative={false}
          />
          <NumberInput
            label='Panele për string'
            value={panelsPerString}
            onChange={(v) => setPanelsPerString(whole(v, 1))}
            min={1}
            max={100}
            allowDecimal={false}
            allowNegative={false}
          />
        </div>

        <fieldset className='rounded-xl border border-line p-3'>
          <legend className='px-1 text-xs font-semibold text-secondary'>
            Stringje për çdo fushë
          </legend>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            {strings.map((count, i) => (
              <NumberInput
                key={fieldLabelAt(i)}
                label={fieldName(fieldLabelAt(i))}
                value={count}
                onChange={(v) =>
                  setStrings((prev) =>
                    prev.map((s, k) => (k === i ? whole(v, 1) : s)),
                  )
                }
                min={1}
                max={500}
                allowDecimal={false}
                allowNegative={false}
              />
            ))}
          </div>
        </fieldset>

        <div className='grid gap-3 sm:grid-cols-2'>
          <NumberInput
            label='U-profila'
            description='Bosh: 2 U-profila për panel'
            placeholder={formatQty(panels * 2)}
            value={uprofila}
            onChange={(v) => setUprofila(v === '' ? '' : whole(v, 0))}
            min={0}
            allowDecimal={false}
            allowNegative={false}
          />
          <NumberInput
            label='Kanale metalike (m)'
            placeholder='0'
            value={trays}
            onChange={(v) => setTrays(v === '' ? '' : Math.max(0, Number(v)))}
            min={0}
            allowNegative={false}
          />
        </div>

        <p className='text-sm text-secondary'>
          <b className='text-default'>{formatQty(panels)}</b> panele ·{' '}
          <b className='text-default'>{formatQty(totalStrings)}</b> stringje ·{' '}
          <b className='text-default'>{strings.length}</b> fusha · stringje për
          inverter: {perInverter.join(', ')}
        </p>

        <div className='flex justify-end gap-2'>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            loading={loading}
            leftSection={<IconPlayerPlay size={16} aria-hidden />}
            onClick={() =>
              onSubmit({
                roof: {
                  stringsPerField: strings,
                  inverters,
                  panelsPerString,
                },
                quantities: {
                  uprofila: uprofilaValue,
                  kanale_metalike: trays === '' ? 0 : trays,
                },
              })
            }
          >
            Fillo fazat e punës
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default RoofStartModal;
