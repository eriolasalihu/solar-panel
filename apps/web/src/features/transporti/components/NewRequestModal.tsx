import { Box, Modal, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchInput } from '@/components/common';
import { useTransportProjects } from '../queries';
import { requestPath } from '../routes';

/** «Kërkesë e re» from the board: pick the project, then its request page. */
const NewRequestModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const query = useTransportProjects(q.trim(), opened);
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Kërkesë e re: për cilin projekt?'
      size='md'
    >
      <SearchInput
        label='Projekti'
        value={q}
        onChange={setQ}
        placeholder='Kërko projektin…'
      />
      <Box className='mt-3 flex max-h-96 flex-col gap-1 overflow-y-auto'>
        {(query.data ?? []).map((p) => (
          <UnstyledButton
            key={p.id}
            onClick={() => {
              onClose();
              void navigate(requestPath(p.id));
            }}
            className='flex items-center gap-3 rounded-lg p-2 hover:bg-surface-muted'
          >
            <Box className='min-w-0 flex-1'>
              <Text className='text-sm font-semibold text-default'>
                {p.title}
              </Text>
              <Text className='text-xs text-secondary'>
                {p.code}
                {p.hasSite ? '' : ' · objekti ende pa «si pranohet materiali»'}
              </Text>
            </Box>
            <IconChevronRight size={16} className='text-tertiary' aria-hidden />
          </UnstyledButton>
        ))}
        {query.data?.length === 0 && (
          <Text className='p-2 text-sm text-secondary'>Asnjë projekt.</Text>
        )}
        {query.isLoading && (
          <Text className='p-2 text-sm text-secondary'>Duke kërkuar…</Text>
        )}
      </Box>
    </Modal>
  );
};

export default NewRequestModal;
