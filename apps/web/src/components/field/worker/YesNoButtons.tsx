import { UnstyledButton } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';

type YesNoButtonsProps = {
  label: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
};

const BUTTON =
  'flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl text-2xl font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** Two big toggles, "Po" / "Jo", for a yes/no question of the report. */
const YesNoButtons = ({ label, value, onChange }: YesNoButtonsProps) => (
  <div role='radiogroup' aria-label={label} className='flex gap-3'>
    <UnstyledButton
      role='radio'
      aria-checked={value === true}
      onClick={() => onChange(true)}
      className={`${BUTTON} ${
        value === true
          ? 'bg-primary text-on-primary ring-primary'
          : 'bg-surface text-default ring-line'
      }`}
    >
      <IconCheck size={28} aria-hidden /> Po
    </UnstyledButton>
    <UnstyledButton
      role='radio'
      aria-checked={value === false}
      onClick={() => onChange(false)}
      className={`${BUTTON} ${
        value === false
          ? 'bg-navy text-on-navy ring-navy'
          : 'bg-surface text-default ring-line'
      }`}
    >
      <IconX size={28} aria-hidden /> Jo
    </UnstyledButton>
  </div>
);

export default YesNoButtons;
