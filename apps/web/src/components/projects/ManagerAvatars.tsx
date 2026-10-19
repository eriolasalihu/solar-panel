import { Box, Tooltip } from '@mantine/core';
import { PersonAvatar } from '@/components/common';
import { cx } from '@/components/common/cx';

type ManagerOption = { value: string; label: string; count: number };

/**
 * Who leads the projects, as a row of avatars beside the board (as in a
 * sales pipeline): one tap shows only that person's projects, a second
 * tap shows everyone again. Several can be picked.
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
      className='flex items-center gap-1'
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
              className={cx(
                'rounded-full p-0.5 ring-2 transition',
                on
                  ? 'ring-primary'
                  : value.length > 0
                    ? 'opacity-50 ring-transparent hover:opacity-100'
                    : 'ring-transparent hover:ring-line-strong',
              )}
            >
              <PersonAvatar
                person={{ id: Number(p.value), fullName: p.label }}
                size={32}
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
