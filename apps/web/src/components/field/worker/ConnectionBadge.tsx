import { IconWifi, IconWifiOff } from '@tabler/icons-react';

type ConnectionBadgeProps = {
  /** navigator.onLine */
  online: boolean;
  /** The live stream is connected (statuses change without refresh). */
  live: boolean;
};

/**
 * The phone's connection in the field app's header: "Online" (green dot
 * when live) or "Pa internet" — so the foreman knows a report can go.
 */
const ConnectionBadge = ({ online, live }: ConnectionBadgeProps) => (
  <span
    role='status'
    aria-label={online ? 'Ka internet' : 'Pa internet'}
    className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold ${
      online
        ? 'bg-success-soft text-success-fg'
        : 'bg-danger-soft text-danger-fg'
    }`}
  >
    {online ? (
      <IconWifi size={16} aria-hidden />
    ) : (
      <IconWifiOff size={16} aria-hidden />
    )}
    <span className={online ? 'sr-only min-[420px]:not-sr-only' : ''}>
      {online ? 'Online' : 'Pa internet'}
    </span>
    {online && live && (
      <span
        aria-hidden
        className='h-2 w-2 animate-pulse rounded-full bg-success-solid'
      />
    )}
  </span>
);

export default ConnectionBadge;
