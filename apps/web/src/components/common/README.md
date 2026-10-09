# Common components and design tokens

One palette (the ACE logo: blue `#2667FF`, navy `#101545`, sun yellow
`#FFC93C`), one set of components. Colours live in
`src/assets/styles/theme.css` → `tailwind.config.ts` → `src/config/MantineTheme.ts`.
UI code never uses raw palette classes (`bg-slate-100`, `text-blue-700`) or hex;
`npm run lint:colors` checks it (raw palette classes, hex/rgb literals, raw
Mantine colour names in any `color`/`*Color`/`c`/`bg` prop, colour names used
as tones; `--verbose` lists every hit, a path argument limits it to a folder).

## Tokens (Tailwind classes)

| Token                               | Class examples                                                  | Light                       | Dark                        | Use for                                         |
| ----------------------------------- | --------------------------------------------------------------- | --------------------------- | --------------------------- | ----------------------------------------------- |
| primary                             | `bg-primary` `text-primary` `ring-primary/30` `outline-primary` | #2667FF                     | #2667FF                     | primary fills, focus rings, selected state      |
| primary-hover                       | `hover:bg-primary-hover`                                        | #1F55D6                     | #1F55D6                     | hover of a primary fill                         |
| primary-soft                        | `bg-primary-soft`                                               | #EAF1FF                     | #13224A                     | tinted "ours/selected" backgrounds              |
| primary-fg                          | `text-primary-fg`                                               | #1A47B8                     | #A9C3FF                     | links, primary text/icons on soft or surface    |
| on-primary                          | `text-on-primary`                                               | #FFFFFF                     | #FFFFFF                     | text on a primary fill                          |
| navy                                | `bg-navy`                                                       | #101545                     | #2A3590                     | sidebar, dark brand fills (engineer buttons)    |
| navy-fg                             | `text-navy-fg`                                                  | #101545                     | #ECF0F5                     | brand headings (page titles)                    |
| on-navy / navy-muted / navy-hover   | `text-on-navy` `text-navy-muted` `hover:bg-navy-hover`          | #E6E9F5 / #9AA3C7 / #1C2366 | #E6E9F5 / #B4BCDC / #333FA0 | text and hover on navy                          |
| accent                              | `bg-accent`                                                     | #FFC93C                     | #FFC93C                     | the one thing to look at now (current step)     |
| accent-soft / accent-fg / on-accent | `bg-accent-soft` `text-accent-fg` `text-on-accent`              | #FFF6DA / #7A5300 / #101545 | #3A2E0A / #FFD970 / #101545 | accent tint, accent text, text on accent        |
| canvas                              | `bg-canvas`                                                     | #F6F8FC                     | #090E1A                     | page background                                 |
| surface                             | `bg-surface`                                                    | #FFFFFF                     | #111A2C                     | cards, panels, sheets                           |
| surface-muted                       | `bg-surface-muted`                                              | #F3F6FA                     | #162033                     | inset boxes, table heads, empty states          |
| surface-hover                       | `hover:bg-surface-hover`                                        | #EEF2F8                     | #1C2840                     | hover of rows on a surface                      |
| line                                | `ring-line` `border-line` `divide-line`                         | #E3E8EF                     | #2A3650                     | hairlines, card rings, dividers                 |
| line-strong                         | `border-line-strong`                                            | #C5CEDB                     | #3D4C6A                     | inputs, emphasised borders                      |
| default                             | `text-default`                                                  | #14182F                     | #ECF0F5                     | body text, titles                               |
| secondary                           | `text-secondary`                                                | #5B6478                     | #A0ACBD                     | descriptions, labels, meta                      |
| tertiary                            | `text-tertiary`                                                 | #80899C                     | #76839A                     | non-essential hints only (3:1)                  |
| {status}-soft                       | `bg-success-soft` …                                             | see below                   |                             | tinted background                               |
| {status}-fg                         | `text-danger-fg` …                                              |                             |                             | text/icon on soft AND coloured text on surfaces |
| {status}-line                       | `ring-warning-line` …                                           |                             |                             | ring / border of a tinted box                   |
| {status}-solid                      | `bg-info-solid` `border-l-…-solid` …                            |                             |                             | dots, bars, left edges, solid badges            |

Status values (soft / fg / line / solid):

| Status  | Light                                 | Dark                                  |
| ------- | ------------------------------------- | ------------------------------------- |
| success | #E8F7EF / #0B6B43 / #9AD9B9 / #0D8550 | #0C2A1E / #6EE0A6 / #23704C / #2FBF7A |
| warning | #FFF4E0 / #8A4B00 / #F2C27E / #D97706 | #33220A / #FFC266 / #7A5016 / #F2A33A |
| danger  | #FDECEC / #B4232A / #F2AAAD / #D42A33 | #3A1216 / #FF9C9C / #80313A / #F05A60 |
| info    | #E6F3FD / #075C94 / #9CCDF0 / #0B7BC4 | #0B2740 / #8CCBFF / #215C88 / #3BA5F0 |
| neutral | #EEF1F5 / #46505F / #CBD3DE / #64748B | #1C2638 / #C3CCD9 / #3D4A63 / #8190A8 |

Contrast (checked): every text token ≥ 4.5:1 on canvas and surface, every
`{status}-fg` ≥ 4.5:1 on its soft and on surface, `tertiary` ≥ 3:1, solids ≥ 3:1
on surface, white on `primary` 4.7:1.

`.keep-colors` pins an area to the light values in both schemes (sidebar,
login panel, photo viewer, 3D sky). For Mantine props that take a CSS value
use `var(--ds-primary)`, `var(--ds-navy)`, `var(--ds-navy-fg)`, `var(--ds-accent)`,
`var(--ds-on-accent)`, `var(--ds-warning-fg)`.

The raw Tailwind palette (`slate`, `blue`…) stays in the config for charts,
the 3D scene and illustrations only.

## Mantine colours

`color=` takes only: `brand` (primary), `navy`, `accent`, `success`,
`warning`, `danger`, `info`, `neutral` (10 shades each, index 6 = the base),
plus `dark` (Mantine's dark-scheme surfaces) — also in `submitColor`,
`confirmColor` and any other `*Color` prop. Never `red`/`green`/`gray`/
`yellow`/`orange`/`blue`. From a Tone: `toneToMantine(tone)`. `autoContrast`
is on, so filled `accent`/`warning` get dark text. Defaults: Button radius md
fw 600; ActionIcon/Menu radius md; Badge radius sm, normal case; Modal/Drawer
radius lg; Tooltip withArrow; text inputs size `md` (pass `size='sm'` in dense
tables/filters).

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
  `{ opened: boolean; onClose: () => void; onConfirm: () => void; title: string; message: ReactNode; confirmLabel?: string = 'Konfirmo'; cancelLabel?: string = 'Anulo'; tone?: Tone = 'danger'; confirmColor?: MantineColor (overrides tone, e.g. the Inxhinieri navy `ENGINEER_BUTTON.ink.color`); loading?: boolean }`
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
