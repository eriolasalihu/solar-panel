import { IconCalendar } from '@tabler/icons-react';
import { DatePickerInput, type DatePickerInputProps } from '@mantine/dates';
import { useIsMobile } from '@/hooks';

type DayInputProps = Omit<
  DatePickerInputProps<'default'>,
  'value' | 'onChange' | 'size' | 'valueFormat' | 'dropdownType' | 'type'
> & {
  /** 'yyyy-MM-dd', or null when empty. */
  value: string | null;
  onChange: (value: string | null) => void;
};

/**
 * A calendar day as the API takes it ('yyyy-MM-dd'), shown as "6 Tetor
 * 2026". Picked from a calendar (no typing, so the phone keyboard stays
 * away); on a phone the calendar opens as a modal, easier to tap.
 */
const DayInput = ({ value, onChange, ...props }: DayInputProps) => {
  const isMobile = useIsMobile();
  return (
    <DatePickerInput
      size='md'
      valueFormat='D MMMM YYYY'
      dropdownType={isMobile ? 'modal' : 'popover'}
      leftSection={<IconCalendar size={18} aria-hidden />}
      value={value}
      onChange={onChange}
      {...props}
    />
  );
};

export default DayInput;
