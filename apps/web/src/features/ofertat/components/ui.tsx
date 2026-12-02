import { Box, Text, TextInput, Textarea } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { FormModal } from '@/components/common';
import { TH } from './uiText';

// Small pieces the Ofertat screens share: the table look (as Financa's
// hand-built tables) and the reason dialog every limit change goes through.
// Classes, status words and formatters: uiText.ts.

/** A plain table inside a card, scrolling sideways on a phone. */
export const Table = ({
  head,
  children,
  minWidth = 640,
}: {
  head: ReactNode[];
  children: ReactNode;
  minWidth?: number;
}) => (
  <Box className='-mx-1 overflow-x-auto'>
    <table className='w-full border-collapse' style={{ minWidth }}>
      <thead>
        <tr className='border-b border-line'>
          {head.map((h, i) => (
            <th key={i} className={TH} scope='col'>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </Box>
);

/** A small decimal field (a limit, a datasheet value). */
export const NumField = ({
  value,
  onChange,
  suffix,
  label,
  disabled,
  width = 88,
}: {
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  label: string;
  disabled?: boolean;
  width?: number;
}) => (
  <TextInput
    size='sm'
    aria-label={label}
    inputMode='decimal'
    value={value}
    disabled={disabled}
    onChange={(e) => onChange(e.currentTarget.value)}
    rightSection={
      suffix ? (
        <Text className='text-caption text-secondary'>{suffix}</Text>
      ) : undefined
    }
    rightSectionWidth={
      suffix ? Math.max(28, suffix.length * 8 + 12) : undefined
    }
    styles={{ root: { width } }}
  />
);

/**
 * "Ruaj kufijtë": every change asks for its reason, which the trail keeps
 * ("Çdo ndryshim kërkon arsye dhe shkruhet te Gjurmët").
 */
export const ReasonModal = ({
  opened,
  onClose,
  onSave,
  lines,
  loading,
  title = 'Ruaj ndryshimet',
}: {
  opened: boolean;
  onClose: () => void;
  onSave: (reason: string) => void;
  lines: string[];
  loading?: boolean;
  title?: string;
}) => (
  <ReasonForm
    key={opened ? 'open' : 'closed'}
    opened={opened}
    onClose={onClose}
    onSave={onSave}
    lines={lines}
    loading={loading}
    title={title}
  />
);

const ReasonForm = ({
  opened,
  onClose,
  onSave,
  lines,
  loading,
  title,
}: {
  opened: boolean;
  onClose: () => void;
  onSave: (reason: string) => void;
  lines: string[];
  loading?: boolean;
  title: string;
}) => {
  const [reason, setReason] = useState('');
  const ok = reason.trim().length >= 3;
  return (
    <FormModal
      opened={opened}
      onClose={onClose}
      title={title}
      size='md'
      submitLabel='Ruaj'
      loading={loading}
      disabled={!ok}
      summary='Kufijtë e rinj vlejnë për ofertat dhe versionet e reja.'
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSave(reason.trim());
      }}
    >
      <Box>
        <Text className='mb-2 text-sub font-semibold text-default'>
          Çfarë ndryshon
        </Text>
        <ul className='m-0 list-disc space-y-1 pl-5 text-sub text-secondary'>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Box>
      <Textarea
        label='Arsyeja'
        description='Shkruhet te Gjurmët bashkë me ndryshimin.'
        autosize
        minRows={2}
        required
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        data-autofocus
      />
    </FormModal>
  );
};
