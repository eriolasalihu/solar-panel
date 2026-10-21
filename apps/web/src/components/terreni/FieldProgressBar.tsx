import { fieldPct } from '@/config';

type FieldProgressBarProps = {
  /** 0–100. */
  pct: number;
  /** The project runs late: the bar turns danger. */
  late?: boolean;
  /** Read by screen readers, e.g. "Puna në terren". */
  label: string;
};

/**
 * The project's whole field progress as one bar: navy as it fills, danger
 * when it runs late. One bar reads at a glance on a phone; the phase-by-
 * phase view lives on the project's own screen.
 */
const FieldProgressBar = ({
  pct,
  late = false,
  label,
}: FieldProgressBarProps) => {
  const value = fieldPct(pct);
  return (
    <span
      role='progressbar'
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className='relative block h-1.5 w-full overflow-hidden rounded-full bg-line'
    >
      <span
        className={`absolute inset-y-0 left-0 rounded-full ${
          late ? 'bg-danger-solid' : 'bg-navy'
        }`}
        style={{ width: `${value}%` }}
      />
    </span>
  );
};

export default FieldProgressBar;
