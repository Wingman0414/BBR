const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Initials in a circle: BBR has no profile pictures yet. */
export function Badge({ name }: { name: string }) {
  return (
    <span aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2, #1a2027)', fontWeight: 600, flex: 'none' }}>
      {initials(name)}
    </span>
  );
}

