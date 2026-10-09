import { Tabs } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';

export type CardTab = {
  value: string;
  label: ReactNode;
  icon: Icon;
  /** Rendered only while the tab is open, so it loads its data then. */
  content: ReactNode;
};

/**
 * Tabs inside a card (an item's Përmbledhja / Historiku / …): a 40px tab
 * row that scrolls sideways on phones, each panel padded like a card.
 */
const CardTabs = ({ tabs }: { tabs: CardTab[] }) => {
  const [tab, setTab] = useState(tabs[0]?.value ?? '');
  return (
    <Tabs
      value={tab}
      onChange={(v) => v && setTab(v)}
      keepMounted={false}
      classNames={{
        list: '!flex-nowrap overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        tab: 'min-h-[40px] whitespace-nowrap text-xs font-medium text-secondary data-[active=true]:text-primary-fg',
      }}
    >
      <Tabs.List>
        {tabs.map(({ value, label, icon: TabIcon }) => (
          <Tabs.Tab
            key={value}
            value={value}
            leftSection={<TabIcon size={15} aria-hidden />}
          >
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {tabs.map(({ value, content }) => (
        // No top margin on the panel's first content: DpTable and
        // EmptyState bring their own, which doubles the gap under the tabs.
        <Tabs.Panel key={value} value={value} className='p-4 [&>*]:mt-0'>
          {content}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
};

export default CardTabs;
