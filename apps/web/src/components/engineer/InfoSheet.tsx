import { Button } from '@mantine/core';
import type { ReactNode } from 'react';
import { Sheet, SheetFooter } from '@/components/common';

type InfoSheetProps = {
  opened: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/** A sheet that only shows something, closed with one big button. */
const InfoSheet = ({ opened, onClose, title, children }: InfoSheetProps) => (
  <Sheet opened={opened} onClose={onClose} title={title}>
    {children}
    <SheetFooter>
      <Button size='lg' variant='default' onClick={onClose}>
        Mbyll
      </Button>
    </SheetFooter>
  </Sheet>
);

export default InfoSheet;
