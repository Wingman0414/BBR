import type { ComponentType, SVGProps } from 'react';
import './CardIcon.css';

export type Tint = 'cyan' | 'violet' | 'amber' | 'orange' | 'green' | 'pink' | 'sky' | 'gold' | 'red';

/** A tinted icon badge in front of a card's title (v0.8v). Put it right before the `.card-label`. */
export function CardIcon({ Icon, tint = 'cyan' }: { Icon: ComponentType<SVGProps<SVGSVGElement>>; tint?: Tint }) {
  return (
    <span className={`card-ico tint-${tint}`} aria-hidden="true">
      <Icon />
    </span>
  );
}
