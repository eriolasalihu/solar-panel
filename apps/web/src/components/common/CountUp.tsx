import useCountUp from '@/hooks/useCountUp';
import { formatNumber } from '@/utils';

/**
 * A number that counts up to its value when it appears or changes.
 * `format` gets the in-between value; whole numbers by default.
 */
const CountUp = ({
  value,
  format = (v) => formatNumber(Math.round(v)),
}: {
  value: number;
  format?: (value: number) => string;
}) => <>{format(useCountUp(value))}</>;

export default CountUp;
