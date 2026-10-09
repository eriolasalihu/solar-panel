import {
  ActionIcon,
  Box,
  Button,
  Group,
  Modal,
  Select,
  Text,
  TextInput,
} from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import {
  useCreateRole,
  useDeleteRole,
  useEmployees,
  useRoles,
  useUpdateRole,
} from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { useIsMobile } from '@/hooks';

// Every role and who holds it. Reassigning here updates the Process map and
// everyone's load straight away.
const RolesModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => {
  const isMobile = useIsMobile();
  const { data: roles = [] } = useRoles();
  const { data: employees = [] } = useEmployees();
  const updateRole = useUpdateRole();
  const createRole = useCreateRole();
  const deleteRole = useDeleteRole();
  const [name, setName] = useState('');
  const [holder, setHolder] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(
    null,
  );

  const people = employees.map((e) => ({
    value: String(e.id),
    label: e.fullName,
  }));

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Rolet dhe kush i mban'
      size='lg'
      centered
      fullScreen={isMobile}
    >
      <Box className='flex flex-col divide-y divide-line'>
        {roles.map((role) => (
          <Box key={role.id} className='flex items-center gap-3 py-2.5'>
            <Text className='min-w-0 flex-1 truncate text-sm font-medium'>
              {role.name}
            </Text>
            <Select
              size='xs'
              className='w-44'
              placeholder='Vakant'
              clearable
              aria-label={`Kush e mban rolin ${role.name}`}
              data={people}
              value={role.employeeId ? String(role.employeeId) : null}
              onChange={(v) =>
                updateRole.mutate({
                  id: role.id,
                  payload: { employeeId: v ? Number(v) : null },
                })
              }
            />
            <ActionIcon
              variant='subtle'
              color='danger'
              aria-label={`Fshi rolin ${role.name}`}
              onClick={() => setDeleting({ id: role.id, name: role.name })}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Box>
        ))}
      </Box>
      <Text className='mt-2 text-xs text-secondary'>
        Fshirja e një roli e heq atë edhe nga fazat ku ishte caktuar.
      </Text>

      <Box
        component='form'
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          createRole.mutate(
            {
              name: name.trim(),
              description: null,
              employeeId: holder ? Number(holder) : null,
            },
            {
              onSuccess: () => {
                setName('');
                setHolder(null);
              },
            },
          );
        }}
        className='mt-4 flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3 sm:flex-row sm:items-end'
      >
        <TextInput
          size='xs'
          className='flex-1'
          label='Rol i ri'
          placeholder='p.sh. Mbikëqyrës i instalimit'
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Select
          size='xs'
          className='sm:w-44'
          label='Mbahet nga'
          placeholder='Vakant'
          clearable
          data={people}
          value={holder}
          onChange={setHolder}
        />
        <Button
          type='submit'
          size='xs'
          variant='light'
          leftSection={<IconPlus size={14} />}
          disabled={!name.trim()}
          loading={createRole.isPending}
        >
          Shto rol
        </Button>
      </Box>
      <Group justify='flex-end' mt='lg'>
        <Button onClick={onClose}>U krye</Button>
      </Group>

      <ConfirmModal
        opened={deleting !== null}
        title='Fshi rolin'
        message={`Të fshihet roli «${deleting?.name ?? ''}»? Hiqet edhe nga fazat ku ishte caktuar. Mund ta rikthesh nga Koshi brenda 30 ditëve.`}
        confirmLabel='Po, fshije'
        loading={deleteRole.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          deleteRole.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </Modal>
  );
};

export default RolesModal;
