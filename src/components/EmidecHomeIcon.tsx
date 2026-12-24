import type { ReactNode } from 'react';

export type HomeIconKind = 'case' | 'scan' | 'heart' | 'wave' | 'interpret';

/** Small, decorative SVGs. Every meaning is also written beside the icon. */
export function EmidecHomeIcon({ kind }: { readonly kind: HomeIconKind }) {
  const paths = {
    case: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M7 9h10M7 13h6" /></>,
    scan: <><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" /><circle cx="12" cy="12" r="4" /><path d="M9 12h6" /></>,
    heart: <><path d="M12 20s-8-4.6-8-10.2C4 6.8 5.9 5 8.3 5c1.6 0 2.8.8 3.7 2 1-1.2 2.1-2 3.7-2C18.1 5 20 6.8 20 9.8 20 15.4 12 20 12 20Z" /><path d="M8 12h2l1-2 2 4 1-2h2" /></>,
    wave: <><path d="M2 12c2.5-5 4.5-5 7 0s4.5 5 7 0 4.5-5 6 0" /><path d="M3 19h18" /></>,
    interpret: <><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /><path d="M8 9h8M8 13h5M16 16l1.5 1.5L20 15" /></>,
  } satisfies Record<HomeIconKind, ReactNode>;

  return <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>;
}
