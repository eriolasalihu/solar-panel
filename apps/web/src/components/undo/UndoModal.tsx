import { Box, Modal, Text } from '@mantine/core';
import { UndoList } from '@/components/undo';

/**
 * "Zhbëj një veprim", opened from the user menu: the latest actions, each
 * with its "Zhbëj".
 */
const UndoModal = ({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) => (
  <Modal
    opened={opened}
    onClose={onClose}
    title='Zhbëj një veprim'
    size='md'
    radius='lg'
    classNames={{ title: 'text-base font-semibold text-default' }}
  >
    <Text className='-mt-2 mb-3 text-sm text-secondary'>
      Kthen të dhënat siç ishin para veprimit. Nëse dikush tjetër i ka ndryshuar
      ndërkohë, zhbërja nuk lejohet.
    </Text>
    <Box className='-mx-2'>{opened && <UndoList />}</Box>
  </Modal>
);

export default UndoModal;
