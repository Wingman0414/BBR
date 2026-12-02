import type { SVGProps } from 'react';

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const HomeIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M3.5 11.2L12 4l8.5 7.2" /><path d="M5.8 9.4V19a1.5 1.5 0 001.5 1.5h9.4a1.5 1.5 0 001.5-1.5V9.4" /><path d="M10 20.5v-5a1 1 0 011-1h2a1 1 0 011 1v5" /></svg>
);
export const TrainIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M1.5 12h21" /><g fill="currentColor" stroke="none"><rect x="3" y="8" width="2.3" height="8" rx="1" /><rect x="6.3" y="5" width="2.7" height="14" rx="1.2" /><rect x="15" y="5" width="2.7" height="14" rx="1.2" /><rect x="18.7" y="8" width="2.3" height="8" rx="1" /></g></svg>
);
export const FuelIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M5.5 3v5.3a2.7 2.7 0 005.4 0V3M8.2 3v5.5M8.2 11v10" /><path d="M16.6 11.8V21" /><path d="M16.6 3c2.3 1.5 3.4 4.4 3.4 8.8h-3.4z" fill="currentColor" /></svg>
);
export const ProgressIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M3 11.5l5-3.6 3.6 2.4L19.5 4.5" /><path d="M15.8 4.2h4v4" /><g fill="currentColor" fillOpacity=".9" stroke="none"><rect x="3" y="16.6" width="3" height="4" rx=".7" /><rect x="8" y="14.6" width="3" height="6" rx=".7" /><rect x="13" y="12.6" width="3" height="8" rx=".7" /><rect x="18" y="10.6" width="3" height="10" rx=".7" /></g></svg>
);
export const CalendarIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><rect x="3" y="5" width="18" height="16" rx="2.6" /><path d="M3 10h18M8 3v4M16 3v4" /><g fill="currentColor" stroke="none"><rect x="6.7" y="12.6" width="2.4" height="2" rx=".5" /><rect x="10.8" y="12.6" width="2.4" height="2" rx=".5" /><rect x="14.9" y="12.6" width="2.4" height="2" rx=".5" /><rect x="6.7" y="16.4" width="2.4" height="2" rx=".5" /><rect x="10.8" y="16.4" width="2.4" height="2" rx=".5" /></g></svg>
);
/** Three people: BBR Connect community. */
export const FeedIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><circle cx="12" cy="7.5" r="3" /><path d="M6.8 20v-.8a5.2 5.2 0 0110.4 0v.8z" /><circle cx="5.6" cy="9.2" r="2.2" /><path d="M2 18.5v-.4a3.7 3.7 0 014.3-3.6" /><circle cx="18.4" cy="9.2" r="2.2" /><path d="M22 18.5v-.4a3.7 3.7 0 00-4.3-3.6" /></svg>
);
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>
);
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const InfoIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg>
);
export const HeartIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 20s-7-4.4-9-9a4.9 4.9 0 019-3.4A4.9 4.9 0 0121 11c-2 4.6-9 9-9 9z" /></svg>
);
export const CommentIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4 5h16v11H9l-5 4z" /></svg>
);
export const TrophyIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M9 17h6v3H9z" /></svg>
);
export const FlameIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 21a6 6 0 006-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4.5-3 7a6 6 0 006 6z" /></svg>
);
export const ClockIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
export const LayersIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 4l9 4.5-9 4.5-9-4.5zM3 13l9 4.5 9-4.5" /></svg>
);
export const ScanIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M17 9v6" /></svg>
);
export const MealIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4 16h16M6 16a6 6 0 0 1 12 0M12 8v2M3 19h18" /></svg>
);
export const PlanIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><rect x="4.8" y="4.5" width="14.4" height="17" rx="2.2" /><rect x="9" y="2.6" width="6" height="3.6" rx="1" /><path d="M8 11l1.4 1.4L12 9.8M8 16.2l1.4 1.4L12 15M14.2 11h2.4M14.2 16.2h2.4" /></svg>
);
export const CheckInIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" /><path d="M8 12h2l1-2 2 4 1-2h2" /></svg>
);
/* Fuel diary icons (v0.8s): meals and macros. */
export const SunriseIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M6.5 16a5.5 5.5 0 0111 0M3 19.5h18M12 4.5v2.5M4.6 8.6l1.8 1.8M19.4 8.6l-1.8 1.8M2 16h2M20 16h2" /></svg>
);
export const BowlIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M3 12h18a9 9 0 01-18 0zM8 8.5c0-1.6 1.4-2.8 3-2.4 .8-1.4 3-1.5 3.9 0 1.5-.2 2.6 1 2.6 2.4" /><path d="M9 21h6" /></svg>
);
export const AppleIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 7.5c-1.6-1.2-4.5-1.3-6 .7-1.9 2.5-1 7.3 1.4 10.3 1.3 1.6 2.8 2.2 4.6 1.3 1.8.9 3.3.3 4.6-1.3 2.4-3 3.3-7.8 1.4-10.3-1.5-2-4.4-1.9-6-.7z" /><path d="M12 7.5c0-2 .8-3.5 2.5-4.5M12 5.5c-1-1.6-2.6-2-4-1.6" /></svg>
);
export const ProteinIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4.5 13.5c-1.3-3.6 1.6-7.5 6.4-8.3 4.6-.8 8.6 1.3 9 4.4.4 3.4-3 6.4-7.7 7.1-3.6.5-6.7-.9-7.7-3.2z" /><path d="M4.5 13.5c.7 2.6 3.8 4.4 7.7 3.9 4.6-.6 7.8-3.3 7.8-6.6" /><ellipse cx="9.4" cy="10.2" rx="1.6" ry="1.2" /></svg>
);
export const GrainIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 21V6M12 6c-1.4-1-1.4-2.6 0-3.5 1.4.9 1.4 2.5 0 3.5zM12 11c-2.4.1-3.8-1.2-4-3.4 2.3 0 3.8 1.2 4 3.4zM12 11c2.4.1 3.8-1.2 4-3.4-2.3 0-3.8 1.2-4 3.4zM12 15.5c-2.4.1-3.8-1.2-4-3.4 2.3 0 3.8 1.2 4 3.4zM12 15.5c2.4.1 3.8-1.2 4-3.4-2.3 0-3.8 1.2-4 3.4z" /></svg>
);
export const DropIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 3c3.4 4 6 7.3 6 10.6a6 6 0 01-12 0C6 10.3 8.6 7 12 3z" /><path d="M9.2 14.2a2.9 2.9 0 002.6 2.7" /></svg>
);
export const LeafIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M12 21v-7M12 14c0-4.4-3-7.3-8-7.5 0 4.6 3.2 7.5 8 7.5zM12 12c.3-4.2 3.2-6.9 8-7 0 4.4-3.2 7-8 7" /></svg>
);
export const ChevronRightIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M9 5l7 7-7 7" /></svg>
);
export const MinusIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M5 12h14" /></svg>
);
/** Capsule: vitamins and minerals (v0.8t). */
export const PillIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><g transform="rotate(-45 12 12)"><rect x="1.5" y="7.2" width="21" height="9.6" rx="4.8" /><path d="M12 7.2H6.3a4.8 4.8 0 000 9.6H12z" fill="currentColor" fillOpacity=".35" /><path d="M12 7.2v9.6M5.5 10h2.2" /></g></svg>
);
/** Flexed arm: muscles worked (v0.8v). */
export const MuscleIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><path d="M4 20c-.6-3 0-6 1.6-8.6L8.5 6.5c.6-1 .4-2.2-.4-2.9L9.9 3c1.6.5 2.6 1.9 2.4 3.6l-.6 4c1.8-1.5 4.3-2 6.5-1.1 2.4 1 3.6 3.6 2.8 6.1-.9 2.8-3.6 4.4-6.5 4.4z" /><path d="M11.7 10.6c-.6 1.7-.4 3.4.6 4.9" /></svg>
);
/** Bathroom scale: body weight (v0.8v). */
export const ScaleIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8 9a5.5 5.5 0 018 0l-2 2.3a2.6 2.6 0 00-4 0z" /><path d="M12 11.3l1.2-2" /></svg>
);
/** Gear: settings (v0.9a top bar). */
export const GearIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
);
/** Grip: hold and drag to reorder. */
export const GripIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p}><g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></g></svg>
);
