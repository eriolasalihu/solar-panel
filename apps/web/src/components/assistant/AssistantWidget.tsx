import { ActionIcon, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconSparkles, IconX } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { ASSISTANT_TEXT } from '@/config';
import { useAssistantAccess } from '@/hooks';
import { AssistantChat } from '@/components/assistant';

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
          size={58}
          radius='xl'
          variant='filled'
          aria-label={opened ? 'Mbyll asistentin' : ASSISTANT_TEXT.title}
          aria-expanded={opened}
          className={cx(
            'fixed right-4 z-[301] shadow-fab transition-transform hover:scale-105 md:right-7',
            // Phones: hidden while the chat fills the screen.
            opened && 'max-sm:hidden',
            // Phones: above the bottom bar (its height: AdminLayout).
            'bottom-[calc(var(--tab-bar,0px)+0.75rem)] md:bottom-7',
          )}
        >
          {opened ? <IconX size={24} /> : <IconSparkles size={24} />}
        </ActionIcon>
      </Tooltip>
    </>
  );
};

export default AssistantWidget;
