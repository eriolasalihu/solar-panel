import { Box } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { CardTitle, ProfileCard, TextAction } from '../ui';

export const DutiesCard = ({
  duties,
  canEdit,
  onEdit,
}: {
  duties: string[];
  canEdit: boolean;
  onEdit: () => void;
}) => (
  <ProfileCard labelledBy='pu-duties'>
    <CardTitle
      id='pu-duties'
      title='Përgjegjësitë'
      className='mb-2.5'
      action={canEdit && <TextAction onClick={onEdit}>Ndrysho</TextAction>}
    />
    {duties.length ? (
      <Box
        component='ul'
        className='m-0 flex list-none flex-col gap-3 p-0 text-body leading-[1.45]'
      >
        {duties.map((d, i) => (
          <Box component='li' key={i} className='flex gap-3'>
            <IconCheck
              size={18}
              stroke={2.2}
              aria-hidden
              className='mt-0.5 shrink-0 text-primary'
            />
            <span>{d}</span>
          </Box>
        ))}
      </Box>
    ) : (
      <Box className='text-body text-secondary'>
        Ende pa përgjegjësi të shkruara.
      </Box>
    )}
  </ProfileCard>
);
