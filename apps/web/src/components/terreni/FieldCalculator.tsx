import { Box, Button, NumberInput, Text } from '@mantine/core';
import { IconDeviceFloppy } from '@tabler/icons-react';
import { useState } from 'react';
import { useSaveFieldPlan } from '@/api/queries';
import { Card, SectionHeader } from '@/components/common';
import { FIELD_CALC_DEFAULTS } from '@/config';
import type { FieldPlan } from '@/interfaces';
import {
  cableMetres,
  formatNumber,
  gcr,
  pitch,
  shadowLength,
  tableHeight,
  winterSunAngle,
} from '@/utils';

const n = (v: string | number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const Result = ({
  label,
  formula,
  value,
  strong,
}: {
  label: string;
  formula: string;
  value: string;
  strong?: boolean;
}) => (
  <Box
    className={`flex items-baseline justify-between gap-3 border-b border-dashed border-line py-2 last:border-b-0 ${
      strong ? 'text-lg' : 'text-base'
    }`}
  >
    <Box className='min-w-0'>
      <Text className='font-semibold text-default'>{label}</Text>
      <Text className='font-mono text-[13px] text-secondary'>{formula}</Text>
    </Box>
    <Text
      className={`shrink-0 font-bold tabular-nums ${strong ? 'text-navy-fg' : 'text-default'}`}
    >
      {value}
    </Text>
  </Box>
);

/**
 * "Llogaritjet e terrenit" (PDF p.14): the distance between rows with no
 * winter-noon shade and the ground cover, from the latitude, the table
 * length and the tilt (Prishtinë's example by default); plus the cable to
 * order. The final decision stays in PV*SOL / PVsyst.
 */
const FieldCalculator = ({
  projectId,
  plan,
}: {
  projectId: number;
  plan: FieldPlan | null;
}) => {
  const save = useSaveFieldPlan();
  const [lat, setLat] = useState<string | number>(
    plan?.siteLat != null
      ? Math.round(plan.siteLat * 100) / 100
      : FIELD_CALC_DEFAULTS.latitude,
  );
  const [length, setLength] = useState<string | number>(
    plan?.panelLengthM ?? FIELD_CALC_DEFAULTS.panelLengthM,
  );
  const [tilt, setTilt] = useState<string | number>(
    plan?.tiltDeg ?? FIELD_CALC_DEFAULTS.tiltDeg,
  );
  const [trace, setTrace] = useState<string | number>(120);
  const [cables, setCables] = useState<string | number>(4);

  const L = n(length, FIELD_CALC_DEFAULTS.panelLengthM);
  const beta = n(tilt, FIELD_CALC_DEFAULTS.tiltDeg);
  const alpha = winterSunAngle(n(lat, FIELD_CALC_DEFAULTS.latitude));
  const H = tableHeight(L, beta);
  const D = shadowLength(H, alpha);
  const P = pitch(L, beta, alpha);
  const ratio = gcr(L, P);
  const f = (v: number, d = 2) =>
    Number.isFinite(v) ? formatNumber(v, d) : '—';

  return (
    <Card className='flex flex-col gap-4'>
      <SectionHeader
        title='Llogaritësi i terrenit'
        description='Distanca mes rreshtave pa hije në mesditë të ditës më të shkurtër.'
        order={3}
        size='sm'
      />
      <Box className='grid grid-cols-3 gap-2'>
        <NumberInput
          label='Gjerësia'
          decimalScale={2}
          rightSection={<Text className='pr-2 text-sm text-secondary'>°</Text>}
          decimalSeparator=','
          inputMode='decimal'
          min={0}
          max={66}
          value={lat}
          onChange={setLat}
        />
        <NumberInput
          label='Gjatësia L'
          decimalScale={2}
          rightSection={<Text className='pr-2 text-sm text-secondary'>m</Text>}
          decimalSeparator=','
          inputMode='decimal'
          min={0}
          value={length}
          onChange={setLength}
        />
        <NumberInput
          label='Këndi β'
          decimalScale={1}
          rightSection={<Text className='pr-2 text-sm text-secondary'>°</Text>}
          decimalSeparator=','
          inputMode='decimal'
          min={0}
          max={60}
          value={tilt}
          onChange={setTilt}
        />
      </Box>
      <Box>
        <Result
          label='Këndi i diellit në dimër α'
          formula='90° − gjerësia − 23,45°'
          value={`${f(alpha, 1)}°`}
        />
        <Result
          label='Lartësia e tavolinës H'
          formula='L × sin β'
          value={`${f(H)} m`}
        />
        <Result
          label='Gjatësia e hijes D'
          formula='H ÷ tan α'
          value={`${f(D, 1)} m`}
        />
        <Result
          label='Distanca mes rreshtave P'
          formula='D + L × cos β'
          value={`${f(P, 1)} m`}
          strong
        />
        <Result
          label='Mbulimi i tokës GCR'
          formula='L ÷ P'
          value={f(ratio)}
          strong
        />
      </Box>
      <Button
        variant='default'
        size='md'
        leftSection={<IconDeviceFloppy size={18} aria-hidden />}
        loading={save.isPending}
        onClick={() =>
          save.mutate({
            projectId,
            siteLat: n(lat, FIELD_CALC_DEFAULTS.latitude),
            panelLengthM: L,
            tiltDeg: beta,
          })
        }
      >
        Ruaj vlerat në planin e projektit
      </Button>

      <Box className='border-t border-line pt-4'>
        <Text className='mb-2 text-base font-semibold text-default'>
          Kablli për porosi
        </Text>
        <Box className='grid grid-cols-2 gap-2'>
          <NumberInput
            label='Gjatësia e trasesë'
            rightSection={
              <Text className='pr-2 text-sm text-secondary'>m</Text>
            }
            inputMode='decimal'
            min={0}
            value={trace}
            onChange={setTrace}
          />
          <NumberInput
            label='Numri i kabllove'
            inputMode='numeric'
            min={0}
            value={cables}
            onChange={setCables}
          />
        </Box>
        <Result
          label='Metra kabllo'
          formula='trasea × kabllot × 1,05 (5 % rezervë)'
          value={`${f(cableMetres(n(trace, 0), n(cables, 0)), 0)} m`}
          strong
        />
      </Box>
      <Text className='text-sm text-secondary'>
        Shumë projekte pranojnë pak hije në mëngjes dhe mbrëmje në dimër, që të
        vendosin më shumë panele. Vendimi përfundimtar merret në PV*SOL ose
        PVsyst.
      </Text>
    </Card>
  );
};

export default FieldCalculator;
