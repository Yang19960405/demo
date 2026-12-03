// Paths supplied in the user's style-skeleton-all.html. Do not redraw.
import type { SVGProps } from 'react';
const shapes = {
  "cart": "<circle cx=\"9\" cy=\"20\" r=\"1.5\"></circle><circle cx=\"18\" cy=\"20\" r=\"1.5\"></circle><path d=\"M3 4h2l2.5 11h11L21 7H6\"></path>",
  "coin": "<circle cx=\"12\" cy=\"12\" r=\"8\"></circle><path d=\"M9 10h6M9 14h6\"></path>",
  "swap": "<path d=\"M4 8h13l-3-3M20 16H7l3 3\"></path>",
  "goods": "<path d=\"M12 3l8 4.5v9L12 21l-8-4.5v-9z\"></path><path d=\"M4 7.5l8 4.5 8-4.5\"></path><path d=\"M12 12v9\"></path>",
  "doc": "<path d=\"M6 3h8l4 4v14H6z\"></path><path d=\"M14 3v4h4\"></path>",
  "home": "<path d=\"M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z\"></path>",
  "ledger": "<path d=\"M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z\"></path><path d=\"M5 18a2 2 0 0 1 2-2h11\"></path><path d=\"M9 8h5\"></path>",
  "report": "<path d=\"M4 20V10\"></path><path d=\"M10 20V4\"></path><path d=\"M16 20v-7\"></path><path d=\"M22 20H2\"></path>",
  "manage": "<circle cx=\"12\" cy=\"12\" r=\"3\"></circle><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1\"></path>",
  "people": "<circle cx=\"9\" cy=\"8\" r=\"3\"></circle><path d=\"M3 20a6 6 0 0 1 12 0\"></path><path d=\"M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.7\"></path>",
  "store": "<path d=\"M4 10l1-6h14l1 6\"></path><path d=\"M4 10v10h16V10\"></path><path d=\"M10 20v-6h4v6\"></path>",
  "tag": "<path d=\"M3 12V4h8l10 10-8 8z\"></path><circle cx=\"8\" cy=\"9\" r=\"1.5\"></circle>"
} as const;
export type WarmIconName = keyof typeof shapes;
export default function WarmIcon({ name, ...props }: SVGProps<SVGSVGElement> & {name: WarmIconName}) { return <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth={1.7} strokeLinecap='round' strokeLinejoin='round' aria-hidden='true' {...props} dangerouslySetInnerHTML={{__html: shapes[name]}} />; }
