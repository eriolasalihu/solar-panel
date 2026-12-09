import { Modal } from '@mantine/core';
import { useEffect, useState } from 'react';
import { cx } from '@/components/common';
import { useIsMobile } from '@/hooks';
import { ATLAS } from './atlas-index';
import { atlasFigureUrl, atlasSection, atlasSheet } from './atlas';
import type { AtlasFigure } from './atlasTypes';

/** One figure on its own paper colour, with the PDF's label above it. */
const Figure = ({
  code,
  fig,
  template,
  className,
}: {
  code: string;
  fig: AtlasFigure;
  template?: string;
  className?: string;
}) => (
  <figure className={cx('m-0 flex flex-col gap-1.5', className)}>
    <figcaption className='text-[11px] font-semibold uppercase tracking-[0.1em] text-tertiary'>
      Fig. {fig.n} · {fig.caption}
    </figcaption>
    <span
      className='flex items-center justify-center overflow-hidden rounded-xl'
      style={{ background: fig.bg }}
    >
      <img
        src={atlasFigureUrl(code, fig, template)}
        alt={fig.caption}
        width={fig.w}
        height={fig.h}
        loading='lazy'
        className='block h-auto max-h-[60vh] w-full object-contain'
      />
    </span>
  </figure>
);

/**
 * The atlas sheet of a phase or step: the main drawing, its two smaller
 * views, and (for a phase) its steps' sheets to page through.
 */
export const AtlasModal = ({
  code,
  template,
  opened,
  onClose,
}: {
  code: string;
  template?: string;
  opened: boolean;
  onClose: () => void;
}) => {
  const mobile = useIsMobile();
  const [shown, setShown] = useState(code);
  useEffect(() => {
    if (opened) setShown(code);
  }, [opened, code]);

  const phase = code.split('.')[0] ?? code;
  const steps = Object.keys(ATLAS[atlasSection(template)]).filter(
    (c) => c === phase || c.startsWith(`${phase}.`),
  );
  const sheet = atlasSheet(shown, template);
  if (!sheet) return null;
  const [main, ...rest] = sheet.figs;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size='xl'
      fullScreen={mobile}
      title={
        <span className='flex flex-col gap-0.5'>
          <span className='text-[11px] font-semibold uppercase tracking-[0.1em] text-tertiary'>
            Skica teknike · {shown}
          </span>
          <span className='text-[18px] font-bold'>{sheet.title}</span>
        </span>
      }
    >
      <div className='flex flex-col gap-4'>
        {steps.length > 1 && (
          <div className='flex flex-wrap gap-1.5'>
            {steps.map((c) => (
              <button
                key={c}
                type='button'
                onClick={() => setShown(c)}
                className={cx(
                  'rounded-full border px-3 py-1 text-[13px] font-semibold',
                  c === shown
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-surface text-secondary hover:text-default',
                )}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        {main && <Figure code={shown} fig={main} template={template} />}
        {rest.length > 0 && (
          <div className='grid gap-4 sm:grid-cols-2'>
            {rest.map((f) => (
              <Figure key={f.n} code={shown} fig={f} template={template} />
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
