import { Tooltip } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';
import { useApiHealth } from '@/api/queries';

/**
 * Only when the server can't be reached: a red "Pa lidhje" in the header.
 * While it works there is nothing to say, so nothing is shown.
 */
const ApiStatus = () => {
  const { isError } = useApiHealth();
  if (!isError) return null;

  return (
    <Tooltip
      label='Serveri nuk arrihet. Ndryshimet nuk ruhen deri sa të kthehet lidhja.'
      withArrow
      multiline
      w={260}
    >
      <span
        role='status'
        className='inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-1.5 text-xs font-medium text-danger-fg'
      >
        <IconPlugConnectedX size={15} aria-hidden />
        <span className='hidden sm:inline'>Pa lidhje</span>
      </span>
    </Tooltip>
  );
};

export default ApiStatus;
