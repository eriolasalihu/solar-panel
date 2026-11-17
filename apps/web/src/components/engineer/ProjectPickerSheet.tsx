import { Box, Text, UnstyledButton } from '@mantine/core';
import { ENGINEER_TEXT } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { phaseLine } from '@/utils';
import { InfoSheet } from '@/components/engineer';

type ProjectPickerSheetProps = {
  opened: boolean;
  onClose: () => void;
  projects: IEngineerProject[];
  currentId: number | null;
  onPick: (id: number) => void;
  /** One sentence above the list: why a project is asked for. */
  description?: string;
  /** The pick is being saved (the buttons wait). */
  busy?: boolean;
};

/** "Ku je sot?": the open projects as big buttons. */
const ProjectPickerSheet = ({
  opened,
  onClose,
  projects,
  currentId,
  onPick,
  description,
  busy = false,
}: ProjectPickerSheetProps) => {
  const open = projects.filter((p) => !p.finished);
  return (
    <InfoSheet opened={opened} onClose={onClose} title='Zgjidh projektin'>
      {description && (
        <Text className='mb-3 text-base text-secondary'>{description}</Text>
      )}
      {open.length === 0 && (
        <Text className='text-base text-secondary'>
          {ENGINEER_TEXT.noOpenProjects}
        </Text>
      )}
      <Box component='ul' className='flex flex-col gap-2' aria-busy={busy}>
        {open.map((p) => (
          <li key={p.id}>
            <UnstyledButton
              onClick={() => onPick(p.id)}
              disabled={busy}
              aria-current={p.id === currentId ? 'true' : undefined}
              className='flex min-h-[64px] w-full flex-col justify-center rounded-xl bg-surface px-4 py-3 text-left ring-1 ring-line hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 aria-[current=true]:ring-2 aria-[current=true]:ring-navy-fg'
            >
              <Text className='text-lg font-bold text-default'>{p.name}</Text>
              <Text className='text-base text-secondary'>{phaseLine(p)}</Text>
            </UnstyledButton>
          </li>
        ))}
      </Box>
    </InfoSheet>
  );
};

export default ProjectPickerSheet;
