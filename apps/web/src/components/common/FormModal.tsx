import { IconCheck, IconInfoCircle } from '@tabler/icons-react';
import { Box, Button, Text, type MantineColor } from '@mantine/core';
import type { FormEvent, ReactNode } from 'react';
import { Sheet, SheetFooter } from '@/components/common';

type FormModalProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  size?: string;
  /** The form's submit handler, e.g. `(e) => void handleSubmit(save)(e)`. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  /** Repeats the action, e.g. "Dërgo kërkesën", "Shto në stok". */
  submitLabel: string;
  /**
   * Colour of the submit button: toneToMantine(tone), or a CSS colour such
   * as the Inxhinieri's navy (`ENGINEER_BUTTON.ink.color`). Brand by default.
   */
  submitColor?: MantineColor;
  /** The button that closes without doing anything; "Anulo" by default. */
  cancelLabel?: string;
  /**
   * One sentence above the buttons saying what will happen, updated as
   * the form is filled in ("Do të shtoni 360 copë në depo…").
   */
  summary?: ReactNode;
  /**
   * Puts the summary in the footer, which then sticks on every screen
   * (long forms, where the sentence would scroll out of sight).
   */
  summaryInFooter?: boolean;
  loading?: boolean;
  /** Disables submitting, e.g. until a file is chosen. */
  disabled?: boolean;
  children: ReactNode;
};

/**
 * The shell every workspace form shares: a large modal (full screen on
 * phones), the fields, a live summary sentence, then a big submit button
 * and a quieter "Anulo". On phones the buttons stick to the bottom, above
 * the iPhone's home indicator, so they stay reachable while typing.
 */
const FormModal = ({
  opened,
  onClose,
  title,
  size = 'lg',
  onSubmit,
  submitLabel,
  submitColor,
  cancelLabel = 'Anulo',
  summary,
  summaryInFooter = false,
  loading,
  disabled,
  children,
}: FormModalProps) => (
  <Sheet opened={opened} onClose={onClose} title={title} size={size}>
    <form onSubmit={onSubmit} noValidate>
      <Box className='flex flex-col gap-5'>{children}</Box>
      {/* What will happen, one quiet line above the buttons. */}
      {summary && !summaryInFooter && (
        <Box
          aria-live='polite'
          className='mt-4 flex items-start gap-2 text-sm text-secondary'
        >
          <IconInfoCircle size={16} aria-hidden className='mt-0.5 shrink-0' />
          <Text component='div' className='min-w-0 text-sm'>
            {summary}
          </Text>
        </Box>
      )}
      <SheetFooter summary={summaryInFooter ? summary : undefined}>
        <Button size='md' variant='default' onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type='submit'
          size='md'
          color={submitColor}
          leftSection={<IconCheck size={18} aria-hidden />}
          loading={loading}
          disabled={disabled}
        >
          {submitLabel}
        </Button>
      </SheetFooter>
    </form>
  </Sheet>
);

export default FormModal;
