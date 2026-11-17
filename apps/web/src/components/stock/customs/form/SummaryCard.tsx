import { Box, Button, Text, Title } from '@mantine/core';
import type { ReleaseForm } from '@/components/stock/customs/hooks';
import { DESTINATIONS, eur, num } from '@/components/stock/customs/model';

interface SummaryCardProps {
  form: ReleaseForm;
  seesAmounts: boolean;
  sending: boolean;
  onSend: () => void;
  onDraft: () => void;
}

interface RowProps {
  label: string;
  value: string;
}

const Row = ({ label, value }: RowProps) => (
  <Box className='flex items-baseline justify-between gap-3'>
    <Text className='text-sub text-on-navy'>{label}</Text>
    <Text className='text-sub font-bold text-white'>{value}</Text>
  </Box>
);

/** The live summary (navy): what is asked, what it costs, what happens next. */
const SummaryCard = ({
  form,
  seesAmounts,
  sending,
  onSend,
  onDraft,
}: SummaryCardProps) => {
  const { values, product, project } = form;
  const onSite = values.destination === 'site';
  const depot = DESTINATIONS.find((d) => d.value === values.destination);
  const next = [
    'Besi e aprovon kërkesën',
    'Erza e paguan doganën dhe ngarkon DUD-in',
    'Besi e cakton transportin',
    onSite
      ? `${values.receiver ?? 'Pranuesi'} e pranon në terren, me sasi dhe foto`
      : 'Besi e pranon në depo dhe stoku normal rritet',
  ];
  return (
    <Box
      component='aside'
      aria-label='Përmbledhja'
      className='rounded-card bg-navy p-5 text-on-navy shadow-card max-xl:order-1 xl:sticky xl:top-4'
    >
      <Text className='text-sub font-bold text-white'>Përmbledhja</Text>
      <Title order={2} className='mt-2 text-[19px] font-extrabold text-white'>
        {num(values.quantity)} × {product?.name ?? 'Produkt'}
      </Title>
      <Text className='mt-0.5 text-sub text-on-navy'>
        →{' '}
        {onSite
          ? `${project?.title ?? 'Zgjidh projektin'} · direkt në terren`
          : depot?.label}
      </Text>

      <Box className='mt-4 flex flex-col gap-1.5 border-y border-white/15 py-3'>
        {seesAmounts && form.sum && (
          <Row label='Dogana (vlerësim)' value={eur(form.sum.toPay)} />
        )}
        <Row label='Transporti' value='e shton Besi' />
        <Row
          label='Mbeten në doganë'
          value={`${num(form.remaining)} të lira`}
        />
      </Box>

      <Text className='mt-3 text-label uppercase tracking-label text-navy-muted'>
        Çka ndodh pastaj
      </Text>
      <Box
        component='ol'
        className='m-0 mt-2 flex list-none flex-col gap-2 p-0'
      >
        {next.map((line, index) => (
          <Box component='li' key={line} className='flex gap-2.5'>
            <Box
              aria-hidden
              className='flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-white'
            >
              {index + 1}
            </Box>
            <Text className='text-sub text-on-navy'>{line}</Text>
          </Box>
        ))}
      </Box>

      <Button
        fullWidth
        variant='white'
        className='mt-4'
        disabled={form.problem !== null}
        loading={sending}
        onClick={onSend}
      >
        Dërgo kërkesën te Besi
      </Button>
      {form.problem && (
        <Text className='mt-2 text-caption text-navy-muted'>
          {form.problem}
        </Text>
      )}
      <Button
        fullWidth
        variant='outline'
        className='mt-2 !border-white/30 !text-white hover:!bg-white/10'
        disabled={values.quantity === 0}
        onClick={onDraft}
      >
        Ruaj si draft
      </Button>
    </Box>
  );
};

export default SummaryCard;
