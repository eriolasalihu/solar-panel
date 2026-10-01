import { Button, Group, Modal, Text } from '@mantine/core';

type ConfirmDeleteModalProps = {
  opened: boolean;
  title: string;
  description: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

const ConfirmDeleteModal = ({
  opened,
  title,
  description,
  loading,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) => (
  <Modal opened={opened} onClose={onClose} title={title} centered>
    <Text className='text-sm text-secondary'>{description}</Text>
    <Group justify='flex-end' mt='lg'>
      <Button variant='default' onClick={onClose}>
        Cancel
      </Button>
      <Button color='red' loading={loading} onClick={onConfirm}>
        Delete
      </Button>
    </Group>
  </Modal>
);

export default ConfirmDeleteModal;
