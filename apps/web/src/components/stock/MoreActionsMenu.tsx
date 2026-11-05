import {
  ActionIcon,
  Button,
  Menu,
  Text,
  type ButtonProps,
} from '@mantine/core';
import { IconChevronDown, IconDots, type Icon } from '@tabler/icons-react';
import { STOCK_ACTIONS } from '@/config';

type MoreAction = {
  label: string;
  /** One plain sentence under the label: what it does. */
  description: string;
  icon: Icon;
  onClick: () => void;
  /** 'danger' for an action that undoes or throws something away. */
  color?: 'danger';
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

/**
 * The rarely used actions, behind one clearly labeled button. Each item is
 * large (well over 44px) with a sentence saying what it does.
 */
const MoreActionsMenu = ({
  items,
  label = STOCK_ACTIONS.more,
  icon: TargetIcon = IconDots,
  size = 'md',
  fullWidth = false,
  radius,
  iconOnly = false,
}: MoreActionsMenuProps) => (
  <Menu position='bottom-end' width={340} shadow='md' withinPortal>
    <Menu.Target>
      {iconOnly ? (
        <ActionIcon size={36} radius='xl' variant='default' aria-label={label}>
          <TargetIcon size={18} aria-hidden />
        </ActionIcon>
      ) : (
        <Button
          size={size}
          fullWidth={fullWidth}
          radius={radius}
          variant='default'
          leftSection={<TargetIcon size={20} aria-hidden />}
          rightSection={<IconChevronDown size={18} aria-hidden />}
        >
          {label}
        </Button>
      )}
    </Menu.Target>
    <Menu.Dropdown className='max-w-[calc(100vw-2rem)]'>
      {items.map(
        ({ label: itemLabel, description, icon: ItemIcon, ...item }) => (
          <Menu.Item
            key={itemLabel}
            className='py-3'
            color={item.color}
            leftSection={<ItemIcon size={24} aria-hidden />}
            onClick={item.onClick}
          >
            <Text component='span' className='block text-base font-semibold'>
              {itemLabel}
            </Text>
            <Text
              component='span'
              className={`block text-sm ${item.color ? 'text-danger-fg' : 'text-secondary'}`}
            >
              {description}
            </Text>
          </Menu.Item>
        ),
      )}
    </Menu.Dropdown>
  </Menu>
);

export default MoreActionsMenu;
