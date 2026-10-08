import { ActionIcon, Box, Button, Menu } from '@mantine/core';
import {
  IconDotsVertical,
  IconEye,
  IconGavel,
  IconTrash,
} from '@tabler/icons-react';
import { DAMAGE_TEXT, STOCK_ACTIONS } from '@/config';
import { useDamageReportView } from '@/hooks';
import type { IDamageReport } from '@/interfaces';
import { damageWhat } from '@/utils';

/**
 * The actions at the end of a damage row: "Vendos" for managers while it
 * waits (it opens the detail drawer, where the decision is made), then a
 * kebab menu with the details and, for its reporter, deleting it.
 */
const DamageRowActions = ({ report }: { report: IDamageReport }) => {
  const view = useDamageReportView(report);
  const what = damageWhat(report);

  return (
    <Box className='flex items-center justify-end gap-1'>
      {view.canDecide && (
        <Button
          size='xs'
          h={30}
          className='shrink-0'
          leftSection={<IconGavel size={16} aria-hidden />}
          aria-label={`${STOCK_ACTIONS.decideDamage}: ${what}`}
          onClick={view.openDetails}
        >
          {STOCK_ACTIONS.decideDamage}
        </Button>
      )}
      <Menu position='bottom-end' shadow='md' withinPortal>
        <Menu.Target>
          <ActionIcon
            size={30}
            className='shrink-0'
            variant='subtle'
            color='neutral'
            aria-label={`${STOCK_ACTIONS.more}: ${what}`}
          >
            <IconDotsVertical size={16} aria-hidden />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconEye size={16} aria-hidden />}
            onClick={view.openDetails}
          >
            {DAMAGE_TEXT.details}
          </Menu.Item>
          {view.canDelete && (
            <>
              <Menu.Divider />
              <Menu.Item
                color='danger'
                leftSection={<IconTrash size={16} aria-hidden />}
                onClick={view.remove}
              >
                {STOCK_ACTIONS.deleteDamage}
              </Menu.Item>
            </>
          )}
        </Menu.Dropdown>
      </Menu>
    </Box>
  );
};

export default DamageRowActions;
