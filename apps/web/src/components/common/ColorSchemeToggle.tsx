import {
  ActionIcon,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { IconMoon, IconSun } from '@tabler/icons-react';

/**
 * The light/dark switch in the header. Mantine saves the choice in
 * localStorage; index.html applies it before the app loads.
 */
const ColorSchemeToggle = () => {
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');
  const isDark = scheme === 'dark';
  const label = isDark ? 'Kalo në pamjen e çelët' : 'Kalo në pamjen e errët';

  return (
    <Tooltip label={label} withArrow>
      <ActionIcon
        variant='default'
        size='lg'
        radius='md'
        aria-label={label}
        onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
      >
        {isDark ? <IconSun size={20} /> : <IconMoon size={20} />}
      </ActionIcon>
    </Tooltip>
  );
};

export default ColorSchemeToggle;
