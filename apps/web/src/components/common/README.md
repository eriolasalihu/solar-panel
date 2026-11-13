# Common components and design tokens

One palette (deep blue `#11396A`, navy `#0B2241`, a cool grey page
`#EDF2F6`, amber `#F0A33A` for the one thing to look at), one font (Plus
Jakarta Sans, self-hosted in `src/assets/fonts`), one set of components.
Colours live in
`src/assets/styles/theme.css` → `tailwind.config.ts` → `src/config/MantineTheme.ts`.
UI code never uses raw palette classes (`bg-slate-100`, `text-blue-700`) or hex;
`npm run lint:colors` checks it (raw palette classes, hex/rgb literals, raw
Mantine colour names in any `color`/`*Color`/`c`/`bg` prop, colour names used
as tones; `--verbose` lists every hit, a path argument limits it to a folder).

## Tokens (Tailwind classes)

| Token                                                   | Class examples                                                  | Light                                 | Dark                                  | Use for                                                           |
| ------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| primary                                                 | `bg-primary` `text-primary` `ring-primary/30` `outline-primary` | #11396A                               | #2E6AC2                               | main buttons, the open tab, the picked filter pill, focus rings   |
| primary-hover                                           | `hover:bg-primary-hover`                                        | #0C2C54                               | #265CAC                               | hover of a primary fill                                           |
| primary-soft                                            | `bg-primary-soft`                                               | #DCEAF7                               | #1C2D4B                               | the second (soft blue) button, tinted "ours/selected" backgrounds |
| primary-fg                                              | `text-primary-fg`                                               | #154688                               | #9AC4F4                               | links, primary text/icons on soft or surface                      |
| on-primary                                              | `text-on-primary`                                               | #FFFFFF                               | #FFFFFF                               | text on a primary fill (also plain white text on dark fills)      |
| navy                                                    | `bg-navy`                                                       | #0B2241                               | #24457A                               | dark brand fills                                                  |
| navy-fg                                                 | `text-navy-fg`                                                  | #041936                               | #E6EDF7                               | brand headings                                                    |
| on-navy / navy-muted / navy-hover                       | `text-on-navy` `text-navy-muted` `hover:bg-navy-hover`          | #DBEBFA / #9AAEC9 / #163868           | #DBEBFA / #AEC0D8 / #2E5490           | text and hover on navy                                            |
| sidebar / sidebar-active / sidebar-hover / sidebar-tile | `bg-sidebar` `bg-sidebar-active` …                              | #0B2241 / #163868 / #122D52 / #1C385D | #0F1B31 / #24457A / #182846 / #39557C | the menu panel, its open item, hover, the logo tile               |
| on-sidebar / sidebar-muted                              | `text-on-sidebar` `text-sidebar-muted`                          | #DBEBFA / #9AAEC9                     | #C3CFE5 / #859AB7                     | menu text, menu group titles                                      |
| accent                                                  | `bg-accent`                                                     | #F0A33A                               | #F0A33A                               | the one thing to look at now (current step)                       |
| accent-soft / accent-fg / on-accent                     | `bg-accent-soft` `text-accent-fg` `text-on-accent`              | #FAEED8 / #884E04 / #0B2241           | #372B13 / #F0C277 / #0C1220           | accent tint, accent text, text on accent                          |
| canvas                                                  | `bg-canvas`                                                     | #EDF2F6                               | #0C1220                               | page background                                                   |
| surface                                                 | `bg-surface`                                                    | #FFFFFF                               | #151D2A                               | cards, panels, sheets                                             |
| surface-muted                                           | `bg-surface-muted`                                              | #F4F7FC                               | #1B2435                               | inset boxes, empty states                                         |
| surface-hover                                           | `hover:bg-surface-hover`                                        | #E9EFF6                               | #222C3F                               | hover of rows on a surface                                        |
| control / control-line                                  | `bg-control` `ring-control-line`                                | #FFFFFF / #D8E0E8                     | #1E2736 / #31394C                     | fields, the white button, filter pills                            |
| line                                                    | `ring-line` `border-line` `divide-line`                         | #E3E9F0                               | #262D3D                               | hairlines, dividers, card rings in the dark scheme                |
| line-strong                                             | `border-line-strong`                                            | #CFD9E3                               | #31394C                               | emphasised borders                                                |
| default                                                 | `text-default`                                                  | #0B2239                               | #E6EDF7                               | body text, titles                                                 |
| secondary                                               | `text-secondary`                                                | #4A6178                               | #B5C1D1                               | descriptions, labels, meta                                        |
| tertiary                                                | `text-tertiary`                                                 | #5B7189                               | #8593A6                               | non-essential hints only                                          |
| {status}-soft                                           | `bg-success-soft` …                                             | see below                             |                                       | tinted background                                                 |
| {status}-fg                                             | `text-danger-fg` …                                              |                                       |                                       | text/icon on soft AND coloured text on surfaces                   |
| {status}-line                                           | `ring-warning-line` …                                           |                                       |                                       | ring / border of a tinted box                                     |
| {status}-solid                                          | `bg-info-solid` `border-l-…-solid` …                            |                                       |                                       | dots, bars, left edges, solid badges                              |

Status values (soft / fg / line / solid):

| Status  | Light                                 | Dark                                  |
| ------- | ------------------------------------- | ------------------------------------- |
| success | #DCEFE1 / #1A6F48 / #B5DFC8 / #2E9E6A | #123224 / #69DCA1 / #236446 / #2FBF7A |
| warning | #FAEED8 / #884E04 / #F0D9A8 / #F0A33A | #372B13 / #F0C277 / #6E5424 / #F0A33A |
| danger  | #FBE9E7 / #B42318 / #EECBC9 / #D03B41 | #391F22 / #FF969C / #6A2F33 / #E5484D |
| info    | #DCEAF7 / #154688 / #BDD8E9 / #2F7FC1 | #1C2D4B / #9AC4F4 / #2C4874 / #4A90E2 |
| neutral | #E8EEF4 / #4A6178 / #D5E0EA / #8AA4BC | #1E2736 / #BAC6D4 / #31394C / #8593A6 |

Sizes and shapes (also Tailwind classes): type `text-display` 32/800 (page
title), `text-display-sm` 26/800, `text-kpi` 38/800, `text-title` 17/700,
`text-lead` 15/600, `text-body` 14.5, `text-sub` 13.5, `text-caption` 12.5,
`text-label` 11/700 (uppercase overlines, with `tracking-label`); corners
`rounded-card` 22, `rounded-card-sm` 18, `rounded-tile` 16,
`rounded-field` 14, `rounded-control` 13; shadows `shadow-card`,
`shadow-raised`, `shadow-fab`. In the light scheme a card floats on its
shadow; in the dark scheme it gets a hairline (`dark:ring-1 dark:ring-line`).

Contrast (checked): `default` and `secondary` ≥ 4.5:1 on canvas and surface,
every `{status}-fg` ≥ 4.5:1 on its soft and on surface, `tertiary` ≥ 4.4:1,
white on `primary` 11.6:1 (5.3:1 in the dark scheme). The amber and neutral
solids are below 3:1 on white (2.1 and 2.6), so a dot or bar in those tones
always sits next to its text label.

`.keep-colors` pins an area to the light values in both schemes (login
panel, photo viewer, 3D sky); the sidebar has its own `sidebar` tokens. For Mantine props that take a CSS value
use `var(--ds-primary)`, `var(--ds-navy)`, `var(--ds-navy-fg)`, `var(--ds-accent)`,
`var(--ds-on-accent)`, `var(--ds-warning-fg)`.

The raw Tailwind palette (`slate`, `blue`…) stays in the config for charts,
the 3D scene and illustrations only.

## Mantine colours

`color=` takes only: `brand` (primary), `navy`, `accent`, `success`,
`warning`, `danger`, `info`, `neutral` (10 shades each, index 6 = the base),
plus `dark` (Mantine's dark-scheme surfaces) — also in `submitColor`,
`submitColor` and any other `*Color` prop. Never `red`/`green`/`gray`/
`yellow`/`orange`/`blue`. From a Tone: `toneToMantine(tone)`. `autoContrast`
is on, so filled `accent`/`warning` get dark text. Defaults: Button navy,
44px high, radius 13, fw 600 (`variant='default'` is the white second
button, `variant='light'` the soft blue one); ActionIcon radius 10; Badge
round, normal case; Modal/Drawer radius 22 (Modal padding 28); Popover/Menu
radius 16; Tabs as pills in a white track, the open one filled;
SegmentedControl a tinted track with a white tile; Tooltip withArrow; text
inputs size `md` (46px, radius 14; pass `size='sm'` in dense tables/filters).

## Tones (`src/config/tones.ts`)

`Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'`

| Tone    | Meaning                                              |
| ------- | ---------------------------------------------------- |
| primary | brand, selected, "ours"                              |
| accent  | the one thing to look at now                         |
| success | done, in stock, paid                                 |
| warning | needs attention soon, waiting, low                   |
| danger  | late, missing, failed, destructive                   |
| info    | informative, in progress, scheduled                  |
| neutral | inactive, draft, unknown, categories without meaning |

Configs map every status to a Tone (`StatusLook = { label, tone, icon }`).
Class maps: `TONE_CLASSES` (soft bg + fg text + ring colour; add `ring-1`),
`TONE_SURFACE_CLASSES` (soft bg + ring colour), `TONE_TEXT_CLASSES`,
`TONE_DOT_CLASSES` (solid), `TONE_EDGE_CLASSES` (`border-l-*`, pair with
`border-l-4`). Mantine: `toneToMantine(tone)`. Wire formats that carry
colour names (the server's `TodayTone`) are mapped to a Tone in config
(`TODAY_TONE_TO_TONE`), never used as tones directly.

## Which component for what

All from `@/components/common`. Signatures are exact.

- **Card** — THE surface (any rounded box with a ring). Polymorphic (`component`).
  `{ padding?: 'none'|'sm'|'md'|'lg' = 'md'; tone?: Tone (left edge); tinted?: boolean (with tone: soft tint); interactive?: boolean (hover + focus ring); muted?: boolean (surface-muted); className?; ...BoxProps }`
  e.g. `<Card component={Link} to={path} interactive tone='danger'>`.
- **Panel** — a titled Card for page blocks.
  `{ title: string; description?: string; action?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }`
- **SectionHeader** — the heading of a block (Panel titles, dashboard card titles, page sections).
  `{ title: ReactNode; description?: ReactNode; action?: ReactNode; order?: 2|3|4 = 2; size?: 'sm'|'md'|'lg' = 'md'; id?: string; className?: string }`
  For a `<section>`: `const id = useId(); <section aria-labelledby={id}><SectionHeader id={id} …/>`.
- **SectionLabel** — only a small uppercase overline. `{ children: ReactNode; className?: string = 'mb-2' }`
- **DpPageHeader** — the page title on every page (admin and Inxhinieri; h1, navy).
  `{ title: string; eyebrow?: ReactNode; description?: ReactNode; aside?: ReactNode (stays on the title row: StatusPill, icon button); action?: ReactNode (main button, full width on phones); className?: string }`
- **StatCard** — every KPI / stat tile.
  `{ label: ReactNode; value: ReactNode; icon?: Icon | ReactElement; note?: ReactNode; tone?: Tone = 'primary'; highlight?: boolean (tint + edge); colorValue?: boolean (number in tone colour); layout?: 'stack'|'inline'|'compact' = 'stack'; to?: string (route or '#id'); onClick?: () => void; linkLabel?: string; className?: string }`
  `stack`: label row, big number, note (dashboard KPIs). `inline`: icon left, small label over the number. `compact`: the number over a short label, minimal padding, for a narrow row of three tiles on a phone (Inxhinieri "Sot": `<StatCard layout='compact' value label to tone colorValue />`).
- **KpiStrip** — the numbers of an admin list in one bordered strip (dot + small label, number under it; 2 columns on a phone, 4 from `sm`). A cell with `onClick` becomes a filter button (`active` = on). Use it above admin tables (Malli i dëmtuar); StatCard stays for dashboards and the Inxhinieri.
  `{ items: { label: string; value: ReactNode; tone: Tone; onClick?: () => void; active?: boolean }[]; label?: string = 'Përmbledhje' }`
- **StatusPill** — THE status chip (icon + word on the tone's tint). Never wider than its container: a long label wraps onto a second line.
  `{ look: StatusLook; size?: 'sm'|'md' = 'md' }`
- **TagPill** — a category/tag chip (partner type, product family, deal phase: `<TagPill label={phaseName(p)} tone={phaseTone(p)} />`). Wraps like StatusPill.
  `{ label: string; tone?: Tone = 'neutral'; icon?: Icon; size?: 'sm'|'md' = 'sm' }`
- **IconTile** — an icon on a tinted square/circle (CategoryIcon, alert rows, coming-soon).
  `{ icon: Icon | ReactElement; tone?: Tone = 'primary'; size?: 'sm'|'md'|'lg'|'xl' = 'md' (32/40/48/64px); round?: boolean; ringed?: boolean; label?: string (makes it role="img"); className?: string }`
- **Callout** — tinted message box (Kujdes, Mungon në stok, assistant card, missing data, errors).
  `{ tone?: Tone = 'info'; icon?: Icon | null (null = none; default per tone); title?: ReactNode; children?: ReactNode; action?: ReactNode; role?: 'alert'|'status'; titleComponent?: 'p'|'h2'|'h3'|'h4' = 'p'; id?: string; className?: string }`
- **EmptyState** — the one empty state. `{ icon?: Icon; title?: ReactNode; children: ReactNode (the sentence); action?: ReactNode (the button(s)); compact?: boolean (admin size: small icon, text-sm); className?: string }`
- **LoadState** — loading skeleton / error Callout / empty / content. `{ loading?; error?: string | null; empty: ReactNode | null; rows?: number = 3; children }`
- **ListRow** — tappable list row (agenda, project picker, notifications, meetings).
  `{ leading?: ReactNode; title: ReactNode; meta?: ReactNode; trailing?: ReactNode (default chevron when interactive); to?: string (route or '#id'); onClick?: () => void; tone?: Tone (left edge); 'aria-label'?: string; className?: string }`
- **ConfirmModal** — "are you sure?" for any action.
  `{ opened: boolean; onClose: () => void; onConfirm: () => void; title: string; message: ReactNode; submitLabel?: string = 'Konfirmo'; cancelLabel?: string = 'Anulo'; tone?: Tone = 'danger'; submitColor?: MantineColor (overrides tone, e.g. the Inxhinieri navy `ENGINEER_BUTTON.ink.color`); loading?: boolean }`
- **FormModal** / **Sheet** / **SheetFooter** — form shell (full screen on phones). `submitColor?: MantineColor` takes `toneToMantine(tone)` or a CSS colour (`ENGINEER_BUTTON.ink.color`). `summaryInFooter` puts the live summary in the footer, which then sticks on every screen (long forms); `SheetFooter` takes the same `summary`.
- **DpTable** extras — `stickyHeader` (header stays under the app bar; hide minor columns per breakpoint via header `className` instead of side-scrolling), `mobileRow(row)` (phones: one compact tappable line with a chevron instead of the label/value card).
- **InfoCard** / **InfoGrid** / **InfoSection** — "Detajet": a card of facts. InfoSection = a title with a brand bar, then rows (icon + label 40% left, value right). `InfoSection { title; rows: { label, value, icon? }[]; empty? }`
- **StatCard** `layout='tile'` — the admin KPI card: label top-left, icon square top-right, the number, a note, a soft tone circle in the corner.
- **DpPagination** + `usePagination(items, 10)` — pages of a client-side list: "Duke shfaqur 1–10 nga 15", page size (10/20/50), page buttons. `compact` for a MasterDetail's `listFooter`; the table and the list share the same `usePagination` state.
- **ItemCell** — the first column of every DpTable: 40px photo/icon, name in bold, small grey line under it. `{ media?: ReactNode; title: ReactNode; subtitle?: ReactNode }`. Status columns use StatusPill at its default size.
- **MasterDetail** / **SelectList** / **DetailPanel** — THE list/detail screen (stock products, damaged goods): a full-width DpTable first; a row click opens the item, the list narrows to the left and the detail fills the right. Keep the open id in the URL with `useOpenParam('product')`.
  `MasterDetail { detail: ReactNode (null = show children); listTitle: string; filters?: ReactNode; list: ReactNode; children (the table view) }` (one card split in two, screen-high, each side scrolls) · `SelectList { items; getKey; selectedKey; onSelect; row: (item) => { media?, title, subtitle?, value?, status?: { label, tone } }; empty? }` · `DetailPanel { media?; title; titleTo?; meta?; actions?; onClose; children }` · **CardTabs** — tabs inside a card (DetailPanel, a product's page): `{ tabs: { value, label, icon, content }[] }`, only the open tab renders
- **PhotoViewer** — photos full screen (swipe/arrows); `{ photos: ViewerPhoto[]; index: number | null; onIndexChange }`. **PhotoDrafts** takes `trailing` (an extra square, e.g. an add-photo tile).
- **NumberedSteps** — `{ steps: ReactNode[]; compact?: boolean (admin size: 28px circles, text-sm) }`.
- **DpTable**, **FilterPills**, **DetailRows**, **PersonAvatar**, **DayInput**, **PhotoDrafts**, **ReportPhotos** (`compact`: smaller thumbnails for admin lists), **UploadProgress**, **VoicePlayer** — restyled with tokens.

Conventions: every component has a JSDoc saying when to use it; the same
names mean the same thing everywhere (`tone`, `size`, `action` for the
button(s) of a block, `to`/`onClick` for what a tile/row opens); classes are
joined with `cx` (`./cx.ts`). StatCard and ListRow share the internal
`ActionCard` (route → Link, `#id` → anchor, click → button).
