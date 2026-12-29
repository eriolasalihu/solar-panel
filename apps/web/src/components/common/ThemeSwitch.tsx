import {
  Box,
  Menu,
  Text,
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
 * «Pamja» in the person's menu: dark, as the device, or light, three small
 * buttons in one row. Each is a menu item, so the arrow keys reach them;
 * picking one keeps the menu open. Mantine saves the choice and
 * color-scheme.js applies it before the app loads.
 */
const ThemeSwitch = () => {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Box className='flex items-center justify-between gap-3 py-1 pl-3 pr-2'>
      <Text className='text-sm text-default'>Pamja</Text>
      <Box
        role='group'
        aria-label='Pamja'
        className='flex items-center gap-0.5 rounded-full bg-surface-muted p-1'
      >
        {SCHEMES.map(({ value, label, icon: SchemeIcon }) => {
          const on = colorScheme === value;
          return (
            <Menu.Item
              key={value}
              // A menu item can't be "checked" (Mantine keeps its role), so
              // the name says which one is on.
              aria-label={on ? `${label}, e zgjedhur` : label}
              data-on={on || undefined}
              title={label}
              closeMenuOnClick={false}
              onClick={() => setColorScheme(value)}
              className={cx(
                '!flex !h-7 !w-7 !min-h-0 !items-center !justify-center !rounded-full !p-0',
                on
                  ? '!bg-navy !text-on-navy'
                  : '!text-secondary hover:!text-default',
              )}
            >
              <SchemeIcon size={16} stroke={1.8} aria-hidden />
            </Menu.Item>
          );
        })}
      </Box>
    </Box>
  );
};

export default ThemeSwitch;
