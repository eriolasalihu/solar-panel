import { ActionIcon, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconSparkles, IconX } from '@tabler/icons-react';
import { cx } from '@/components/common/cx';
import { ASSISTANT_TEXT } from '@/config';
import { useAssistantAccess } from '@/hooks';
import AssistantChat from './AssistantChat';

/**
 * The chat with the company's Claude, like a website's chat: a round ✨
 * bubble in the bottom-right corner of every page that opens the chat
 * window above it and turns into ✕. Only for the people who may use it.
 */
const AssistantWidget = () => {
  const allowed = useAssistantAccess();
  const [opened, { toggle, close }] = useDisclosure(false);
  if (!allowed) return null;
  return (
    <>
      <AssistantChat opened={opened} onClose={close} />
      <Tooltip label={ASSISTANT_TEXT.title} position='left' disabled={opened}>
        <ActionIcon
          onClick={toggle}
          size={56}
          radius='xl'
          variant='filled'
          aria-label={opened ? 'Mbyll asistentin' : ASSISTANT_TEXT.title}
          aria-expanded={opened}
          className={cx(
            'fixed right-5 z-[301] shadow-lg transition-transform hover:scale-105',
            // Phones: hidden while the chat fills the screen.
            opened && 'max-sm:hidden',
            'bottom-[max(1.25rem,env(safe-area-inset-bottom))]',
          )}
        >
          {opened ? <IconX size={26} /> : <IconSparkles size={26} />}
        </ActionIcon>
      </Tooltip>
    </>
  );
};

export default AssistantWidget;
