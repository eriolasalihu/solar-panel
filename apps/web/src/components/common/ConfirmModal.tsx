import {
  Box,
  Button,
  Divider,
  Modal,
  Text,
  type MantineColor,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { TONE_CLASSES, toneToMantine, type Tone } from '@/config';
import { useIsMobile } from '@/hooks';

type ConfirmModalProps = {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  /** The question, as a full sentence saying what will happen. */
  message: ReactNode;
  /** Repeats the action, e.g. "Po, anuloje dërgesën"; "Konfirmo" by default. */
  submitLabel?: string;
  /** The button that closes without doing anything; "Anulo" by default. */
  cancelLabel?: string;
  /** Colour of the confirm button: 'danger' (default) for what can't be undone. */
  tone?: Tone;
  /**
   * Overrides `tone` with a Mantine colour name or a CSS colour, e.g. the
   * Inxhinieri's navy (`ENGINEER_BUTTON.ink.color`, var(--ds-navy): white
   * text ≥ 4.5:1 in both schemes). Same as FormModal's `submitColor`.
   */
  submitColor?: MantineColor;
  /** The round icon on top; by tone (TONE_ICONS) unless given. */
  icon?: Icon;
  loading?: boolean;
  /** Greys out the confirm button, as on FormModal. */
  disabled?: boolean;
};

/**
 * The round icon by the action's tone: a warning for what is risky or
 * can't be undone, a check for what simply goes ahead.
 */
const TONE_ICONS: Record<Tone, Icon> = {
  danger: IconAlertTriangle,
  warning: IconAlertTriangle,
  success: IconCircleCheck,
  primary: IconCircleCheck,
  accent: IconCircleCheck,
  info: IconInfoCircle,
  neutral: IconInfoCircle,
};

/**
 * "Are you sure?" in DP-Admin's style (DpConfirmModal): no header, a round
 * icon in the action's tone, the title and one sentence centred, then a
 * line and the buttons on the right — a quiet cancel, the confirm in the
 * action's colour. Full screen, sliding up, on a phone.
 */
const ConfirmModal = ({
  opened,
  onClose,
  onConfirm,
  title,
  message,
  submitLabel = 'Konfirmo',
  cancelLabel = 'Anulo',
  tone = 'danger',
  submitColor,
  icon,
  loading,
  disabled,
}: ConfirmModalProps) => {
  const isMobile = useIsMobile();
  const TopIcon = icon ?? TONE_ICONS[tone];
  // Corners, centring and the fade-up come from the theme's Modal
  // defaults; only the phone's full screen sliding up is set here.
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size='sm'
      fullScreen={isMobile}
      transitionProps={
        isMobile ? { transition: 'slide-up', duration: 300 } : undefined
      }
      withCloseButton={false}
      // The title names the dialog (Mantine points the dialog's
      // aria-labelledby at it); its header stays hidden, since the same
      // words show centred under the icon.
      title={title}
      classNames={{
        header: 'hidden',
        content: isMobile ? 'flex flex-col' : undefined,
        body: isMobile
          ? 'flex flex-1 flex-col pt-[max(1.5rem,env(safe-area-inset-top))]'
          : 'pt-6',
      }}
    >
      <Box className='flex h-full flex-col'>
        <Box className='flex flex-1 flex-col items-center justify-center gap-2 text-center'>
          <span
            className={`mb-1 flex h-16 w-16 items-center justify-center rounded-full ${TONE_CLASSES[tone]}`}
          >
            <TopIcon size={32} aria-hidden />
          </span>
          <Text className='text-lg font-medium text-default'>{title}</Text>
          <Text component='div' className='text-sm text-secondary'>
            {message}
          </Text>
        </Box>
        <Box className='mt-auto'>
          <Divider className='my-4 md:my-6' />
          <Box className='flex justify-end gap-2 pb-[env(safe-area-inset-bottom)]'>
            <Button variant='subtle' color='neutral' onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button
              color={submitColor ?? toneToMantine(tone)}
              loading={loading}
              disabled={disabled}
              onClick={onConfirm}
              data-autofocus
            >
              {submitLabel}
            </Button>
          </Box>
        </Box>
      </Box>
    </Modal>
  );
};

export default ConfirmModal;
