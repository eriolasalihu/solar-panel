import { PhaseSketch } from '@/components/field';
import type { FieldReport } from '@/interfaces';
import { apiFileUrl } from '@/utils';
import { cx } from '@/components/common/cx';

type FieldReportThumbProps = {
  report: FieldReport;
  /** 'md' 40px (tables, lists), 'lg' 48px (detail header). */
  size?: 'md' | 'lg';
};

/**
 * A report's small picture in the desktop inbox: its first photo as a
 * rounded square, else the phase's sketch.
 */
const FieldReportThumb = ({ report, size = 'md' }: FieldReportThumbProps) => {
  const photo = report.photos[0] ?? report.problemPhotos[0];
  if (!photo) return <PhaseSketch phase={report.phase} size='icon' />;
  return (
    <img
      src={apiFileUrl(photo.url)}
      alt=''
      loading='lazy'
      className={cx(
        'block shrink-0 rounded-lg bg-surface-muted object-cover ring-1 ring-line',
        size === 'lg' ? 'h-12 w-12' : 'h-10 w-10',
      )}
    />
  );
};

export default FieldReportThumb;
