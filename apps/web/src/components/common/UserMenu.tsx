import { Avatar, Button, Menu, Text, UnstyledButton } from '@mantine/core';
import {
  IconChevronDown,
  IconLogin,
  IconLogout,
  IconUserCircle,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { initials } from '@/utils';

/** The signed-in person's menu in the header (profile, log out). */
const UserMenu = () => {
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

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
    <Menu position='bottom-end' radius='md' shadow='md' width={220}>
      <Menu.Target>
        <UnstyledButton
          aria-label='Menuja e përdoruesit'
          className='flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-surface-hover'
        >
          <Avatar radius='xl' size={32} variant='filled' color='brand'>
            {initials(user.fullName)}
          </Avatar>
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
  );
};

export default UserMenu;
