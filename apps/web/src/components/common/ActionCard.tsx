import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Tone } from '@/config';
import { Card, type CardPadding } from '@/components/common';

type ActionCardProps = {
  /** A route, or '#id' to jump to a block on the same screen. */
  to?: string;
  onClick?: () => void;
  padding?: CardPadding;
  tone?: Tone;
  tinted?: boolean;
  'aria-label'?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Internal to common: a Card that opens something — a route (Link), '#id'
 * (a plain anchor, so the browser scrolls) or a click (button) — and is
 * interactive then; a plain Card otherwise. Shared by StatCard and ListRow.
 */
const ActionCard = ({ to, onClick, ...card }: ActionCardProps) => {
  if (to?.startsWith('#')) {
    return <Card component='a' href={to} interactive {...card} />;
  }
  if (to) {
    return <Card component={Link} to={to} interactive {...card} />;
  }
  if (onClick) {
    return (
      <Card
        component='button'
        type='button'
        onClick={onClick}
        interactive
        {...card}
      />
    );
  }
  return <Card {...card} />;
};

export default ActionCard;
