import { Text } from '@mantine/core';
import { FormModal } from '@/components/common';
import { ENGINEER_BUTTON, ENGINEER_TEXT } from '@/config';
import type { IEngineerProject } from '@/interfaces';

type NextPhaseModalProps = {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
  project: IEngineerProject;
  /** The next phase's name; null when closing the last one. */
  nextLabel: string | null;
};

/** Confirms "Kalo në fazën tjetër" (or closing the handover). */
const NextPhaseModal = ({
  opened,
  onClose,
  onConfirm,
  loading,
  project,
  nextLabel,
}: NextPhaseModalProps) => (
  <FormModal
    opened={opened}
    onClose={onClose}
    title={nextLabel ? `Kalo te «${nextLabel}»` : 'Mbyll dorëzimin'}
    size='md'
    onSubmit={(e) => {
      e.preventDefault();
      onConfirm();
    }}
    submitLabel={nextLabel ? `Kalo te «${nextLabel}»` : 'Mbyll projektin'}
    submitColor={ENGINEER_BUTTON.ink.color}
    summary={
      nextLabel
        ? `${project.name} kalon te «${nextLabel}», ${ENGINEER_TEXT.nextPhaseWhy}.`
        : `${project.name} dorëzohet dhe mbyllet, ${ENGINEER_TEXT.nextPhaseWhy}.`
    }
    loading={loading}
  >
    <Text className='text-base text-secondary'>
      Lista e kontrollit e kësaj faze është e plotë. Faza tjetër hapet me listën
      e saj.
    </Text>
  </FormModal>
);

export default NextPhaseModal;
