import { Box, Button, Modal, Text, type MantineColor } from '@mantine/core';
import type { ReactNode } from 'react';
import { toneToMantine, type Tone } from '@/config';

type ConfirmModalProps = {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  /** The question, as a full sentence saying what will happen. */
  message: ReactNode;
  /** Repeats the action, e.g. "Po, anuloje dërgesën"; "Konfirmo" by default. */
  confirmLabel?: string;
  /** The button that closes without doing anything; "Anulo" by default. */
  cancelLabel?: string;
  /** Colour of the confirm button: 'danger' (default) for what can't be undone. */
  tone?: Tone;
  /**
   * Overrides `tone` with a Mantine colour name or a CSS colour, e.g. the
   * Inxhinieri's navy (`ENGINEER_BUTTON.ink.color`, var(--ds-navy): white
   * text ≥ 4.5:1 in both schemes). Same as FormModal's `submitColor`.
   */
  confirmColor?: MantineColor;
  loading?: boolean;
};

/**
 * "Are you sure?" before an action: delete, cancel, confirm a pickup. One
 * sentence, then a quiet cancel and a confirm button in the action's tone
 * (stacked full width on phones).
 */
const ConfirmModal = ({
  opened,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Konfirmo',
  cancelLabel = 'Anulo',
  tone = 'danger',
  confirmColor,
  loading,
}: ConfirmModalProps) => (
  <Modal
    opened={opened}
    onClose={onClose}
    title={title}
    centered
    size='md'
    classNames={{ title: 'text-xl font-bold text-default' }}
    closeButtonProps={{ 'aria-label': 'Mbyll' }}
  >
    <Text component='div' className='text-base text-default'>
      {message}
    </Text>
    <Box className='mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end'>
      <Button size='md' variant='default' onClick={onClose}>
        {cancelLabel}
      </Button>
      <Button
        size='md'
        color={confirmColor ?? toneToMantine(tone)}
        loading={loading}
        onClick={onConfirm}
        data-autofocus
      >
        {confirmLabel}
      </Button>
    </Box>
  </Modal>
);

export default ConfirmModal;
