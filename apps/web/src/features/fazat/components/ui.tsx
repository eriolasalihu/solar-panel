import type { CSSProperties, ReactNode } from 'react';
import type { FazatPerson } from '@/features/terreni/shared/terreni-fazat';
import {
  avatarColor,
  BTN,
  C,
  initials,
  TONE,
  type BtnKind,
  type Tone,
} from '../look';

// The small pieces of the Fazat mocks, drawn as they are there.

export const Pill = ({
  tone,
  children,
  small,
}: {
  tone: Tone;
  children: ReactNode;
  small?: boolean;
}) => (
  <span
    style={{
      flexShrink: 0,
      alignSelf: 'flex-start',
      fontSize: small ? 12 : 12.5,
      fontWeight: 700,
      borderRadius: 99,
      padding: small ? '3px 9px' : '4px 10px',
      background: TONE[tone].bg,
      color: TONE[tone].fg,
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </span>
);

export const Avatar = ({
  person,
  size = 26,
  radius = 9,
  font = 11,
  invert,
}: {
  person: FazatPerson | null | undefined;
  size?: number;
  radius?: number;
  font?: number;
  /** White square with navy letters (on the navy cards). */
  invert?: boolean;
}) => (
  <span
    aria-hidden
    style={{
      flexShrink: 0,
      width: size,
      height: size,
      borderRadius: radius,
      background: invert ? '#FFFFFF' : avatarColor(person),
      color: invert ? C.primary : '#FFFFFF',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: font,
      fontWeight: 700,
    }}
  >
    {initials(person)}
  </span>
);

export const Btn = ({
  kind = 'sec',
  children,
  onClick,
  disabled,
  loading,
  style,
  type = 'button',
}: {
  kind?: BtnKind;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: CSSProperties;
  type?: 'button' | 'submit';
}) => {
  const k = disabled ? BTN.off : BTN[kind];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={{
        minHeight: 44,
        padding: '0 16px',
        border: `1px solid ${k.bd}`,
        borderRadius: 99,
        background: k.bg,
        color: k.fg,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 600,
        cursor: disabled ? 'default' : 'pointer',
        opacity: loading ? 0.7 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
};

export const Kicker = ({
  children,
  color = C.label,
  style,
}: {
  children: ReactNode;
  color?: string;
  style?: CSSProperties;
}) => (
  <div
    style={{
      fontSize: 11.5,
      fontWeight: 700,
      letterSpacing: '0.08em',
      color,
      textTransform: 'uppercase',
      ...style,
    }}
  >
    {children}
  </div>
);

/** A filter pill of the list: "Të miat 9". */
export const FilterPill = ({
  on,
  children,
  onClick,
}: {
  on: boolean;
  children: ReactNode;
  onClick: () => void;
}) => (
  <button
    type='button'
    aria-pressed={on}
    onClick={onClick}
    style={{
      height: 34,
      padding: '0 12px',
      border: `1px solid ${on ? C.primary : C.border}`,
      borderRadius: 99,
      background: on ? C.primary : '#FFFFFF',
      color: on ? '#FFFFFF' : C.ink,
      fontFamily: 'inherit',
      fontSize: 13,
      fontWeight: 600,
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);

/** A dashed "+ Shto …" button. */
export const AddBtn = ({
  children,
  onClick,
  style,
}: {
  children: ReactNode;
  onClick: () => void;
  style?: CSSProperties;
}) => (
  <button
    type='button'
    onClick={onClick}
    style={{
      alignSelf: 'flex-start',
      height: 38,
      padding: '0 14px',
      border: `1px dashed ${C.dashed}`,
      borderRadius: 99,
      background: '#FFFFFF',
      color: C.link,
      fontFamily: 'inherit',
      fontSize: 13.5,
      fontWeight: 600,
      cursor: 'pointer',
      ...style,
    }}
  >
    {children}
  </button>
);

/** A white card of the mocks (radius 24). */
export const Card = ({
  children,
  style,
  label,
  as: Tag = 'section',
}: {
  children: ReactNode;
  style?: CSSProperties;
  label?: string;
  as?: 'section' | 'aside' | 'div';
}) => (
  <Tag
    aria-label={label}
    style={{
      boxSizing: 'border-box',
      background: '#FFFFFF',
      borderRadius: 24,
      padding: 22,
      display: 'flex',
      flexDirection: 'column',
      color: C.ink,
      minWidth: 0,
      ...style,
    }}
  >
    {children}
  </Tag>
);
