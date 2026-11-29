import './social.css';
import type { CSSProperties } from 'react';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** A steady gradient angle per name, so members look a little different from each other. */
const angle = (name: string) => {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${(h % 8) * 45}deg`;
};

/** Initials on the brand gradient: BBR has no profile pictures yet. */
export function Badge({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden="true" className="member-avatar" style={{ '--avatar': `${size}px`, '--avatar-angle': angle(name) } as CSSProperties}>
      {initials(name)}
    </span>
  );
}
