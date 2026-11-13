import {
  ActionIcon,
  Box,
  Button,
  Menu,
  Text,
  type ButtonProps,
} from '@mantine/core';
import { IconChevronDown, IconDots, type Icon } from '@tabler/icons-react';
import { Fragment, useState } from 'react';
import { IconTile } from '@/components/common';
import { cx } from '@/components/common/cx';
import { STOCK_ACTIONS, type Tone } from '@/config';

type MoreAction = {
  label: string;
  /** One plain sentence under the label: what it does. */
  description: string;
  icon: Icon;
  onClick: () => void;
  /** 'danger' for an action that undoes or throws something away. */
  color?: 'danger';
  /** The colour of the icon's tile (neutral by default; danger with `color`). */
  tone?: Tone;
  /** The heading it sits under ("Depoja", "Produktet"…); items keep their order. */
  group?: string;
};

type MoreActionsMenuProps = {
  items: MoreAction[];
  /** The button's words; "Më shumë veprime" unless the menu is narrower. */
  label?: string;
  icon?: Icon;
  size?: ButtonProps['size'];
  /** Fills its cell, rounded like its neighbours (a product's button grid). */
  fullWidth?: boolean;
  radius?: ButtonProps['radius'];
  /** Only the round "…" button (a phone's header), the label read aloud. */
  iconOnly?: boolean;
};

/** Consecutive items under the same heading, in their order. */
const groupsOf = (items: MoreAction[]) => {
  const groups: { name: string | undefined; items: MoreAction[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }
  return groups;
};

/**
 * The rarely used actions, behind one clearly labeled button. Each item is
 * large (well over 44px): its icon on a tinted tile, the action in bold
 * and a sentence saying what it does; items may sit under small headings.
 */
const MoreActionsMenu = ({
  items,
  label = STOCK_ACTIONS.more,
  icon: TargetIcon = IconDots,
  size = 'md',
  fullWidth = false,
  radius,
  iconOnly = false,
}: MoreActionsMenuProps) => {
  const [opened, setOpened] = useState(false);
  return (
    <Menu
      position='bottom-end'
      width={400}
      shadow='md'
      radius={22}
      withinPortal
      opened={opened}
      onChange={setOpened}
    >
      <Menu.Target>
        {iconOnly ? (
          <ActionIcon
            size={36}
            radius='xl'
            variant='default'
            aria-label={label}
          >
            <TargetIcon size={18} aria-hidden />
          </ActionIcon>
        ) : (
          <Button
            size={size}
            fullWidth={fullWidth}
            radius={radius}
            variant='default'
            className={cx(opened && 'ring-4 ring-primary/15')}
            leftSection={<TargetIcon size={20} aria-hidden />}
            rightSection={
              <IconChevronDown
                size={18}
                aria-hidden
                className={cx('transition-transform', opened && 'rotate-180')}
              />
            }
          >
            {label}
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown className='max-w-[calc(100vw-2rem)] p-2'>
        {groupsOf(items).map((group, g) => (
          <Fragment key={group.name ?? `g${g}`}>
            {g > 0 && <Menu.Divider className='mx-2 my-2' />}
            {group.name && (
              <Menu.Label className='px-3 pb-1 pt-2 text-label uppercase tracking-label text-tertiary'>
                {group.name}
              </Menu.Label>
            )}
            {group.items.map(
              ({
                label: itemLabel,
                description,
                icon: ItemIcon,
                tone,
                ...item
              }) => (
                <Menu.Item
                  key={itemLabel}
                  className='rounded-tile px-3 py-3'
                  color={item.color}
                  leftSection={
                    <IconTile
                      icon={ItemIcon}
                      tone={tone ?? (item.color ? 'danger' : 'neutral')}
                      className='!h-11 !w-11 !rounded-[13px]'
                    />
                  }
                  onClick={item.onClick}
                >
                  <Box className='pl-1'>
                    <Text
                      component='span'
                      className={cx(
                        'block text-lead font-bold',
                        item.color ? 'text-danger-fg' : 'text-default',
                      )}
                    >
                      {itemLabel}
                    </Text>
                    <Text
                      component='span'
                      className={`mt-0.5 block text-sub leading-snug ${item.color ? 'text-danger-fg' : 'text-secondary'}`}
                    >
                      {description}
                    </Text>
                  </Box>
                </Menu.Item>
              ),
            )}
          </Fragment>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
};

export default MoreActionsMenu;
