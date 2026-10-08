import { Tooltip } from '@mantine/core';
import { useApiHealth } from '@/api/queries';
import { cx } from './cx';

/** The API connection dot in the header (online / offline / checking). */
const ApiStatus = () => {
  const { isSuccess, isError, isPending } = useApiHealth();

  const state = isPending ? 'checking' : isSuccess ? 'online' : 'offline';
  const dot = {
    checking: 'bg-neutral-solid',
    online: 'bg-success-solid',
    offline: 'bg-danger-solid',
  }[state];
  const stateLabel = {
    checking: 'duke u kontrolluar',
    online: 'në linjë',
    offline: 'jashtë linje',
  }[state];

  return (
    <Tooltip
      label={
        isError
          ? 'nestjs-api nuk arrihet — ekzekutoni npm run dev:api në rrënjën e projektit'
          : 'Lidhja me nestjs-api'
      }
      withArrow
    >
      <span
        aria-label={`API ${stateLabel}`}
        className='inline-flex items-center gap-2 rounded-full bg-surface px-2.5 py-2 text-xs font-medium text-secondary ring-1 ring-line sm:px-3 sm:py-1.5'
      >
        <span className='relative flex h-2 w-2'>
          {state === 'online' && (
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-success-solid opacity-60' />
          )}
          <span
            className={cx('relative inline-flex h-2 w-2 rounded-full', dot)}
          />
        </span>
        <span className='hidden sm:inline'>API {stateLabel}</span>
      </span>
    </Tooltip>
  );
};

export default ApiStatus;
