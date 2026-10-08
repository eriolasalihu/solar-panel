import { Popover, Text } from '@mantine/core';
import type { ReactElement } from 'react';

type HintPopoverProps = {
  /** The short explanation shown on tap. */
  hint: string;
  /** The button that opens it (it takes the popover's ref). */
  children: ReactElement;
};

/** A one-sentence explanation behind a small button, opened by a tap. */
const HintPopover = ({ hint, children }: HintPopoverProps) => (
  <Popover width={260} position='bottom' withArrow shadow='md' radius='md'>
    <Popover.Target>{children}</Popover.Target>
    <Popover.Dropdown>
      <Text className='text-base text-default'>{hint}</Text>
    </Popover.Dropdown>
  </Popover>
);

export default HintPopover;
