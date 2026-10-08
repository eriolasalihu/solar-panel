import type { MantineColor } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';

/**
 * A Tone is what a status or highlight *means*, never a colour name:
 *
 * - primary: brand / selected / "ours" (logo blue)
 * - accent:  the one thing to look at now (sun yellow, dark text)
 * - success: done, in stock, paid
 * - warning: needs attention soon, waiting, low
 * - danger:  late, missing, failed, destructive
 * - info:    neutral-informative, in progress, scheduled
 * - neutral: inactive, draft, unknown, categories without meaning
 *
 * Components turn a Tone into token classes (TONE_* below) or a Mantine
 * colour name (toneToMantine). Configs map each status to a Tone.
 */
export type Tone =
  'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const MANTINE_COLORS: Record<Tone, MantineColor> = {
  primary: 'brand',
  accent: 'accent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info',
  neutral: 'neutral',
};

/** The Mantine palette name for a tone, for `color=` on Button, Badge, Progress… */
export const toneToMantine = (tone: Tone): MantineColor => MANTINE_COLORS[tone];

/** Tinted chip: soft background, coloured text, ring (StatusPill, tiles). */
export const TONE_CLASSES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-fg ring-primary/30',
  accent: 'bg-accent-soft text-accent-fg ring-accent',
  success: 'bg-success-soft text-success-fg ring-success-line',
  warning: 'bg-warning-soft text-warning-fg ring-warning-line',
  danger: 'bg-danger-soft text-danger-fg ring-danger-line',
  info: 'bg-info-soft text-info-fg ring-info-line',
  neutral: 'bg-neutral-soft text-neutral-fg ring-neutral-line',
};

/** Soft tinted background with its ring, no text colour (Callout, attention cards). */
export const TONE_SURFACE_CLASSES: Record<Tone, string> = {
  primary: 'bg-primary-soft ring-primary/30',
  accent: 'bg-accent-soft ring-accent',
  success: 'bg-success-soft ring-success-line',
  warning: 'bg-warning-soft ring-warning-line',
  danger: 'bg-danger-soft ring-danger-line',
  info: 'bg-info-soft ring-info-line',
  neutral: 'bg-neutral-soft ring-neutral-line',
};

/** A small solid dot or bar of the tone, e.g. on a timeline. */
export const TONE_DOT_CLASSES: Record<Tone, string> = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  info: 'bg-info-solid',
  neutral: 'bg-neutral-solid',
};

/** A card's coloured left edge (pair with `border-l-4`). */
export const TONE_EDGE_CLASSES: Record<Tone, string> = {
  primary: 'border-l-primary',
  accent: 'border-l-accent',
  success: 'border-l-success-solid',
  warning: 'border-l-warning-solid',
  danger: 'border-l-danger-solid',
  info: 'border-l-info-solid',
  neutral: 'border-l-neutral-solid',
};

/** A status said in words alone, or an icon: the tone's text colour, no tint. */
export const TONE_TEXT_CLASSES: Record<Tone, string> = {
  primary: 'text-primary-fg',
  accent: 'text-accent-fg',
  success: 'text-success-fg',
  warning: 'text-warning-fg',
  danger: 'text-danger-fg',
  info: 'text-info-fg',
  neutral: 'text-neutral-fg',
};

/** How a status reads: its word, its tone and its icon. */
export type StatusLook = { label: string; tone: Tone; icon: Icon };
