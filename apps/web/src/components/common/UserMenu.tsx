import {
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
  IconId,
  IconUserCircle,
  IconUserPlus,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useRefreshUndoOnChange, useUndoActions } from '@/api/queries';
import { UndoModal } from '@/components/undo';
import { useEmployeeProfileMe } from '@/features/employee-profile/queries';
import { profilePath } from '@/features/employee-profile/routes';
import { useRoles } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { initials } from '@/utils';

/** The signed-in person's menu in the header (profile, undo, light/dark, log out). */
const UserMenu = () => {
  const user = useAuthStore((s) => s.user);
  const { isAdmin } = useRoles();
  // Profili i punonjësit: the own profile, once the flag is on.
  const { on: profileOn, me: profileMe } = useEmployeeProfileMe(Boolean(user));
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
      <Menu position='bottom-end' shadow='md' width={240}>
        <Menu.Target>
          <UnstyledButton
            aria-label='Menuja e përdoruesit'
            // Phones: only the initials tile. Wider: the white chip with
            // the name (the top bar's look, see topBar.ts).
            className='flex h-[46px] items-center gap-2.5 rounded-[14px] transition md:h-10 md:bg-surface md:pl-1.5 md:pr-3 md:shadow-card md:ring-1 md:ring-line/60 md:hover:ring-line-strong'
          >
            <Indicator
              size={10}
              color='brand'
              offset={3}
              withBorder
              disabled={!canUndo}
            >
              <span className='flex h-[46px] w-[46px] items-center justify-center rounded-[14px] bg-primary text-sm font-bold text-on-primary md:h-[30px] md:w-[30px] md:rounded-[9px] md:text-[12px]'>
                {initials(user.fullName)}
              </span>
            </Indicator>
            <Text className='hidden text-sm font-semibold text-default md:block'>
              {user.fullName}
            </Text>
            <IconChevronDown
              size={16}
              aria-hidden
              className='hidden text-secondary md:block'
            />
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
          {profileOn && profileMe.employeeId && (
            <Menu.Item
              component={Link}
              to={profilePath(profileMe.employeeId)}
              leftSection={<IconId size={16} />}
            >
              Profili im i punonjësit
            </Menu.Item>
          )}
          {isAdmin && (
            <Menu.Item
              component={Link}
              to={ROUTE_PATHS.USERS}
              leftSection={<IconUserPlus size={16} />}
            >
              Përdoruesit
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
