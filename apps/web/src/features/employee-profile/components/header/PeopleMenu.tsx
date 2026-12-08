import { Box, Button, Menu, ScrollArea, TextInput } from '@mantine/core';
import { IconChevronDown, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ProfilePerson } from '../../api/employeeProfile';
import { profilePath, type ProfileTabKey } from '../../routes';

/** "Punonjësit ▾": jump to another person's profile, same tab. */
export const PeopleMenu = ({
  people,
  currentId,
  tab,
}: {
  people: ProfilePerson[];
  currentId: number;
  tab: ProfileTabKey;
}) => {
  const [query, setQuery] = useState('');
  const shown = people.filter((p) =>
    p.fullName.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Menu
      position='bottom-end'
      width={280}
      withinPortal
      onClose={() => setQuery('')}
    >
      <Menu.Target>
        <Button
          size='md'
          variant='default'
          rightSection={<IconChevronDown size={14} aria-hidden />}
        >
          Punonjësit
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <TextInput
          aria-label='Kërko punonjës'
          placeholder='Kërko punonjës…'
          leftSection={<IconSearch size={16} aria-hidden />}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          className='p-1'
          data-autofocus
        />
        <ScrollArea.Autosize mah={320}>
          {shown.map((p) => (
            <Menu.Item
              key={p.id}
              component={Link}
              to={profilePath(p.id, tab)}
              disabled={p.id === currentId}
            >
              <Box className='flex flex-col'>
                <span className='font-semibold'>{p.fullName}</span>
                <span className='text-xs text-secondary'>
                  {p.role}
                  {p.status === 'LARGUAR' ? ' · larguar' : ''}
                </span>
              </Box>
            </Menu.Item>
          ))}
        </ScrollArea.Autosize>
      </Menu.Dropdown>
    </Menu>
  );
};
