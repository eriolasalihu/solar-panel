import { Box, Tooltip } from '@mantine/core';
import { PersonAvatar } from '@/components/common';
import { cx } from '@/components/common/cx';

type ManagerOption = { value: string; label: string; count: number };

/**
 * Who leads the projects, as a stack of round avatars beside the board
 * (as in a sales pipeline): one tap shows only that person's projects, a
 * second tap shows everyone again. Several can be picked.
 */
const ManagerAvatars = ({
  options,
  value,
  onChange,
}: {
  options: ManagerOption[];
  value: string[];
  onChange: (value: string[]) => void;
}) => {
  const people = options.filter((o) => o.value !== 'none');
  if (people.length < 2) return null;
  const toggle = (id: string) =>
    onChange(
      value.includes(id) ? value.filter((v) => v !== id) : [...value, id],
    );

  return (
    <Box
      role='group'
      aria-label='Filtro sipas përgjegjësit'
      className='flex items-center -space-x-1.5 pl-0.5'
    >
      {people.map((p) => {
        const on = value.includes(p.value);
        return (
          <Tooltip key={p.value} label={`${p.label} · ${p.count}`}>
            <button
              type='button'
              aria-pressed={on}
              aria-label={`Vetëm projektet e ${p.label}`}
              onClick={() => toggle(p.value)}
              // The ring in the page's colour cuts each avatar out of the
              // one under it; the picked ones take the brand colour and
              // come to the front.
              className={cx(
                'relative rounded-full ring-2 transition hover:z-20 hover:-translate-y-0.5 focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                on
                  ? 'z-10 ring-primary'
                  : value.length > 0
                    ? 'opacity-50 ring-canvas hover:opacity-100'
                    : 'ring-canvas',
              )}
            >
              <PersonAvatar
                person={{ id: Number(p.value), fullName: p.label }}
                size={34}
                round
                withTooltip={false}
              />
            </button>
          </Tooltip>
        );
      })}
    </Box>
  );
};

export default ManagerAvatars;
