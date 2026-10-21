import {
  Avatar,
  Badge,
  Button,
  Indicator,
  Menu,
  Text,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconArrowBackUp,
  IconChevronDown,
  IconLogin,
  IconLogout,
  IconMoon,
  IconSun,
  IconUserCircle,
  IconUserPlus,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useRefreshUndoOnChange, useUndoActions } from '@/api/queries';
import { UndoModal } from '@/components/undo';
import { useRoles } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { initials } from '@/utils';

/** The signed-in person's menu in the header (profile, undo, light/dark, log out). */
const UserMenu = () => {
  const user = useAuthStore((s) => s.user);
  const { isAdmin } = useRoles();
  const clearSession = useAuthStore((s) => s.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Light/dark lives here, not in the header; Mantine saves the choice and
  // index.html applies it before the app loads.
  const { setColorScheme } = useMantineColorScheme();
  const isDark = useComputedColorScheme('light') === 'dark';
  // "Zhbëj" lives here too; a dot on the avatar says there is something.
  const [undoOpen, undo] = useDisclosure(false);
  const { data: actions } = useUndoActions();
  useRefreshUndoOnChange();
  const canUndo = (actions ?? []).some(
    (a) => a.undoable && a.undoneAt === null,
  );

  // Only reachable while VITE_AUTH_ENABLED is off; with it on, the guard has
  // already sent logged-out users to /login.
  if (!user) {
    return (
      <Button
        component={Link}
        to={ROUTE_PATHS.LOGIN}
        size='xs'
        radius='xl'
        leftSection={<IconLogin size={15} />}
      >
        Hyr
      </Button>
    );
  }

  const logout = () => {
    clearSession();
    // Don't leave the previous user's data in the cache.
    queryClient.clear();
    void navigate(ROUTE_PATHS.LOGIN, { replace: true });
  };

  return (
    <>
      <Menu position='bottom-end' radius='md' shadow='md' width={240}>
        <Menu.Target>
          <UnstyledButton
            aria-label='Menuja e përdoruesit'
            className='flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-surface-hover'
          >
            <Indicator
              size={10}
              color='brand'
              offset={3}
              withBorder
              disabled={!canUndo}
            >
              <Avatar radius='xl' size={32} variant='filled' color='brand'>
                {initials(user.fullName)}
              </Avatar>
            </Indicator>
            <Text className='hidden text-sm font-medium text-default sm:block'>
              {user.fullName}
            </Text>
            <IconChevronDown size={14} className='text-secondary' />
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>{user.email}</Menu.Label>
          <Menu.Item
            component={Link}
            to={ROUTE_PATHS.PROFILE}
            leftSection={<IconUserCircle size={16} />}
          >
            Profili
          </Menu.Item>
          {isAdmin && (
            <Menu.Item
              component={Link}
              to={ROUTE_PATHS.REGISTER}
              leftSection={<IconUserPlus size={16} />}
            >
              Shto një llogari
            </Menu.Item>
          )}
          <Menu.Item
            leftSection={<IconArrowBackUp size={16} />}
            rightSection={
              canUndo ? (
                <Badge
                  size='xs'
                  variant='light'
                  circle
                  aria-label='Ka veprime për t’u zhbërë'
                >
                  •
                </Badge>
              ) : null
            }
            onClick={undo.open}
          >
            Zhbëj një veprim
          </Menu.Item>
          <Menu.Item
            leftSection={
              isDark ? <IconSun size={16} /> : <IconMoon size={16} />
            }
            closeMenuOnClick={false}
            onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
          >
            {isDark ? 'Pamja e çelët' : 'Pamja e errët'}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            color='danger'
            leftSection={<IconLogout size={16} />}
            onClick={logout}
          >
            Dil
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <UndoModal opened={undoOpen} onClose={undo.close} />
    </>
  );
};

export default UserMenu;
