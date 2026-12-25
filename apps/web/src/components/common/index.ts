// The shared building blocks. Guide: ./README.md (tokens, tones, which
// component for what).

// Surfaces and structure
export { default as Card, type CardPadding } from './Card';
export { default as Panel } from './Panel';
export { default as SectionHeader } from './SectionHeader';
export { default as SectionLabel } from './SectionLabel';
export { default as DpPageHeader } from './DpPageHeader';
export { default as ListRow } from './ListRow';
export { default as DetailRows } from './DetailRows';
export {
  default as InfoCard,
  InfoGrid,
  InfoSection,
  type InfoRow,
} from './InfoCard';
export { default as NumberedSteps } from './NumberedSteps';

// Status, numbers, messages
export { default as StatusPill, TagPill } from './StatusPill';
export { default as StatCard } from './StatCard';
export { default as KpiStrip } from './KpiStrip';
export { default as CountUp } from './CountUp';
export { default as IconTile } from './IconTile';
export { default as Callout } from './Callout';
export { default as EmptyState } from './EmptyState';
export { default as LoadState } from './LoadState';

// Dialogs and forms
export { default as ConfirmModal } from './ConfirmModal';
export { default as FormModal } from './FormModal';
export { Sheet, SheetFooter } from './Sheet';
export { default as HeaderStats, type HeaderStat } from './HeaderStats';
export {
  ActiveFilters,
  FilterChoices,
  FilterDrawer,
  FilterSection,
} from './FilterDrawer';
export { default as DayInput } from './DayInput';
export { default as FilterPills } from './FilterPills';

// Tables, people, media
export { default as DpTable } from './DpTable';
export { default as DpPagination } from './DpPagination';
export { default as ItemCell } from './ItemCell';
export { default as MasterDetail } from './MasterDetail';
export { default as SelectList, type SelectListRow } from './SelectList';
export { default as DetailPanel } from './DetailPanel';
export { default as CardTabs, type CardTab } from './CardTabs';
export { default as PersonAvatar } from './PersonAvatar';
export { default as PhotoDrafts } from './PhotoDrafts';
export { default as ReportPhotos } from './ReportPhotos';
export { default as PhotoViewer, type ViewerPhoto } from './PhotoViewer';
export { default as UploadProgress } from './UploadProgress';
export { default as VoicePlayer } from './VoicePlayer';

// App chrome
export { default as ApiStatus } from './ApiStatus';
export { default as ServerWaking } from './ServerWaking';
export { default as UserMenu } from './UserMenu';
export { default as ThemeSwitch } from './ThemeSwitch';
export { BackButton } from './BackButton';
export { default as BrandLogo } from './BrandLogo';
export { default as PageLoader } from './PageLoader';
export { PAGE_INPUT } from './pageInput';
export { default as SearchInput } from './SearchInput';
export {
  default as HistoryTimeline,
  type HistoryItem,
} from './HistoryTimeline';
export { default as ActionCard } from './ActionCard';
export { cx } from './cx';
export { TOP_BAR_CONTROL } from './topBar';
export { TabActions } from './TabActions';
export { TabActionsSlot } from './tabActionsSlot';
export { PageCrumbs, type Crumb } from './PageCrumbs';
export { TopBarCenterSlot, TopBarSlot } from './topBarSlot';
export { HeroPill, type HeroPillTone } from './HeroPill';
