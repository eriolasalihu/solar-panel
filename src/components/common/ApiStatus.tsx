import { Tooltip } from '@mantine/core';
import { useApiHealth } from '@/api/queries';

const ApiStatus = () => {
  const { isSuccess, isError, isPending } = useApiHealth();

  const state = isPending ? 'checking' : isSuccess ? 'online' : 'offline';
  const dot = {
    checking: 'bg-slate-400',
    online: 'bg-emerald-500',
    offline: 'bg-red-500',
  }[state];

  return (
    <Tooltip
      label={
        isError
          ? 'nestjs-api is not reachable — run npm run start:dev in ../nestjs-api'
          : 'Connection to nestjs-api'
      }
      withArrow
    >
      <span className='inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-secondary ring-1 ring-slate-200'>
        <span className='relative flex h-2 w-2'>
          {state === 'online' && (
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60' />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${dot}`}
          />
        </span>
        API {state}
      </span>
    </Tooltip>
  );
};

export default ApiStatus;
