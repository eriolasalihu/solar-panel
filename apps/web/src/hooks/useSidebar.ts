import { useLocation } from 'react-router-dom';
import { useSidebarStore } from '@/stores';

/**
 * The pages where the work itself needs the width: a project's profile
 * (also the engineer's) and a Terreni project.
 */
const WORK_PAGES = [
  /^\/projects\/\d+\/?$/,
  /^\/engineer\/projects\/\d+\/?$/,
  /^\/terreni\/\d+\/?$/,
];

export const isWorkPage = (pathname: string) =>
  WORK_PAGES.some((re) => re.test(pathname));

/**
 * The pages with no top bar from a tablet up: the work pages, and Stoku
 * (its own header carries «Kthehu»; the sidebar stays as it is).
 */
export const hidesTopBar = (pathname: string) =>
  isWorkPage(pathname) || /^\/stock\/?$/.test(pathname);

/**
 * Whether the sidebar is folded, the edge button's toggle, and `close`
 * (a tap on the page folds an open sidebar). On a work
 * page it folds on its own; opened there, it stays open until the page
 * changes. Everywhere else it is the person's remembered choice.
 */
export const useSidebar = () => {
  const { pathname } = useLocation();
  const { collapsed, toggle, setCollapsed, openOn, setOpenOn } =
    useSidebarStore();
  if (!isWorkPage(pathname)) {
    return {
      collapsed,
      toggle,
      close: () => setCollapsed(true),
      auto: false,
    };
  }
  const open = openOn === pathname;
  return {
    collapsed: !open,
    toggle: () => setOpenOn(open ? null : pathname),
    close: () => setOpenOn(null),
    auto: true,
  };
};
