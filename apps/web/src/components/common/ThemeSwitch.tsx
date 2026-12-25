import {
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
  type MantineColorScheme,
} from '@mantine/core';
import { IconMoon, IconSun, IconSunMoon, type Icon } from '@tabler/icons-react';
import { cx } from './cx';

const SCHEMES: { value: MantineColorScheme; label: string; icon: Icon }[] = [
  { value: 'dark', label: 'Pamja e errët', icon: IconMoon },
  { value: 'auto', label: 'Si pajisja', icon: IconSunMoon },
  { value: 'light', label: 'Pamja e çelët', icon: IconSun },
];

/**
 * Dark, as the device, or light: three small buttons on the dark top bar
 * (Stoku reference). The same choice as in the person's menu; Mantine
 * saves it and color-scheme.js applies it before the app loads.
 */
const ThemeSwitch = () => {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <div
      role='group'
      aria-label='Pamja'
      className='flex items-center gap-0.5 rounded-full bg-sidebar-hover p-1 ring-1 ring-on-sidebar/10'
    >
      {SCHEMES.map(({ value, label, icon: SchemeIcon }) => {
        const on = colorScheme === value;
        return (
          <Tooltip key={value} label={label} withArrow openDelay={300}>
            <UnstyledButton
              type='button'
              aria-label={label}
              aria-pressed={on}
              onClick={() => setColorScheme(value)}
              className={cx(
                'flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                on
                  ? 'bg-sidebar-active text-on-primary'
                  : 'text-sidebar-muted hover:text-on-primary',
              )}
            >
              <SchemeIcon size={16} stroke={1.8} aria-hidden />
            </UnstyledButton>
          </Tooltip>
        );
      })}
    </div>
  );
};

export default ThemeSwitch;
