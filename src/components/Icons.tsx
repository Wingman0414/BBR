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
