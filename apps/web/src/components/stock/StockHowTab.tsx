import { Box, Text } from '@mantine/core';
import {
  STOCK_GLOSSARY,
  STOCK_HELP_GUIDES,
  STOCK_ROLE_DESCRIPTIONS,
  STOCK_ROLE_LABELS,
  STOCK_STATUS_HINTS,
} from '@/config';
import { StockRole, StockStatus } from '@/interfaces';
import { Card, NumberedSteps, Panel } from '@/components/common';
import { StockStatusBadge } from '@/components/stock';

/** "Ndihmë": short guides in big numbered steps, then the words used. */
const StockHowTab = () => (
  <Box className='flex flex-col gap-6'>
    <Box className='grid gap-6 xl:grid-cols-2'>
      {STOCK_HELP_GUIDES.map((guide) => (
        <Panel key={guide.title} title={guide.title} description={guide.who}>
          <NumberedSteps steps={guide.steps} />
        </Panel>
      ))}
    </Box>

    <Panel
      title='Çka do të thotë gjendja e produktit'
      description='Çdo produkt ka një nga këto tri gjendje, me ngjyrë, shenjë dhe fjalë.'
    >
      <Box component='dl' className='flex flex-col gap-4'>
        {Object.values(StockStatus).map((status) => (
          <Box
            key={status}
            className='flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4'
          >
            <dt className='sm:w-72 sm:shrink-0'>
              <StockStatusBadge status={status} />
            </dt>
            <dd className='text-lg text-default'>
              {STOCK_STATUS_HINTS[status]}
            </dd>
          </Box>
        ))}
      </Box>
    </Panel>

    <Panel
      title='Fjalët që përdorim'
      description='Të njëjtat fjalë i gjeni në çdo faqe të stokut.'
    >
      <Box component='dl' className='grid gap-x-8 gap-y-4 md:grid-cols-2'>
        {STOCK_GLOSSARY.map(({ term, meaning }) => (
          <Box key={term}>
            <Text component='dt' className='text-lg font-bold text-default'>
              {term}
            </Text>
            <Text component='dd' className='text-base text-secondary'>
              {meaning}
            </Text>
          </Box>
        ))}
      </Box>
    </Panel>

    <Panel
      title='Kush çka mund të bëjë'
      description='Administratori e cakton rolin për secilin person te Përdoruesit.'
    >
      <Box className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        {Object.values(StockRole).map((role) => (
          <Card key={role} muted padding='none' className='p-4'>
            <Text className='text-lg font-bold text-default'>
              {STOCK_ROLE_LABELS[role]}
            </Text>
            <Text className='text-base text-secondary'>
              {STOCK_ROLE_DESCRIPTIONS[role]}
            </Text>
          </Card>
        ))}
      </Box>
    </Panel>
  </Box>
);

export default StockHowTab;
