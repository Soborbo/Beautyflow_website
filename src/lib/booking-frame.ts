import { CRM_BOOKING_ORIGIN, CRM_BOOKING_URL } from './booking-links';

export type BookingFrameMessage = { kind: 'height'; height: number } | { kind: 'step' } | null;

/** Upper bound for the frame height: a broken or hostile value must not stretch the page without limit. */
const MAX_HEIGHT = 20000;

/**
 * A keret src-je: a CRM-foglaló címe beágyazott módban, az oldal saját URL-jének minden paraméterével
 * (utm_*, gclid, site…) — a CRM a kampány-attribúciót csak a saját URL-jéből olvassa.
 * Az `embed=1` mindig nyer: egy bejövő `embed` paraméter nem kapcsolhatja ki a beágyazott módot.
 * Az oldal ezt a függvényt inline scriptként futtatja az iframe után (`toString()`), ezért önállónak kell
 * maradnia: se import, se modul-szintű hivatkozás.
 */
export function bookingFrameUrl(base: string, pageSearch: string): string {
  const params = new URLSearchParams(pageSearch);
  params.delete('embed');
  const rest = params.toString();
  return `${base}?embed=1${rest ? `&${rest}` : ''}`;
}

/** A tartalék „új lapon” link: ugyanazok a paraméterek, mint a kereté, de `embed` nélkül (teljes oldalas foglaló). */
export function bookingFallbackUrl(base: string, pageSearch: string): string {
  const params = new URLSearchParams(pageSearch);
  params.delete('embed');
  const rest = params.toString();
  return rest ? `${base}?${rest}` : base;
}

export const bookingFrameSrc = (pageSearch: string): string => bookingFrameUrl(CRM_BOOKING_URL, pageSearch);

/**
 * Reads a postMessage event meant for this page. Only the frame's own window, from the CRM origin,
 * is trusted, and the height must be a sane number; anything else is ignored (null).
 */
export function readBookingFrameEvent(e: { source: unknown; origin: string; data: unknown }, frameWindow: unknown): BookingFrameMessage {
  if (frameWindow == null || e.source !== frameWindow || e.origin !== CRM_BOOKING_ORIGIN) return null;
  if (typeof e.data !== 'object' || e.data === null) return null;
  const d = e.data as { type?: unknown; height?: unknown };
  if (d.type === 'soborbo-booking-step') return { kind: 'step' };
  if (d.type !== 'soborbo-booking-height') return null;
  const h = d.height;
  if (typeof h !== 'number' || !Number.isFinite(h) || h <= 0 || h > MAX_HEIGHT) return null;
  return { kind: 'height', height: Math.ceil(h) };
}

/** Below this width a new booking step always scrolls the frame into view. */
export const DESKTOP_MIN_WIDTH = 1024;

/**
 * The frame height in px at every width: the visible viewport minus the site's sticky header, so the frame
 * scrolls inside and the booking's own sticky bars stay on screen. The CRM's reported content height can shrink
 * the frame for short content, but the page only passes it once the visitor has moved a step: at load the
 * content is still growing, and following it would move the footer twice. It never makes the frame taller
 * than the viewport.
 */
export function bookingFrameHeight(viewportHeight: number, headerHeight: number, reported: number | null): number {
  const viewport = Math.max(0, Math.round(viewportHeight - headerHeight));
  return reported === null ? viewport : Math.min(viewport, reported);
}
