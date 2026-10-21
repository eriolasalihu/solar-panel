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
 * `bare`: straight on the page (no card around), so no inset either.
 */
const CardTabs = ({
  tabs,
  bare = false,
}: {
  tabs: CardTab[];
  bare?: boolean;
}) => {
  const [tab, setTab] = useState(tabs[0]?.value ?? '');
  return (
    <Tabs value={tab} onChange={(v) => v && setTab(v)} keepMounted={false}>
      <Tabs.List className={bare ? undefined : 'mx-4 mt-3'}>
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
        <Tabs.Panel
          key={value}
          value={value}
          className={bare ? 'pt-4 [&>*]:mt-0' : 'p-4 [&>*]:mt-0'}
        >
          {content}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
};

export default CardTabs;
