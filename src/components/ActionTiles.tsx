import { Link } from 'react-router-dom';
import type { ComponentType, SVGProps } from 'react';
import './ActionTiles.css';

export interface ActionTile {
  to: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** A row of glowing shortcut tiles (v0.8m glow look). */
export function ActionTiles({ items, label }: { items: ActionTile[]; label: string }) {
  return (
    <nav className="action-tiles" aria-label={label}>
      {items.map(({ to, label: l, Icon }) => (
        <Link key={to} to={to} className="action-tile">
          <Icon width={28} height={28} />
          <span>{l}</span>
        </Link>
      ))}
    </nav>
  );
}
