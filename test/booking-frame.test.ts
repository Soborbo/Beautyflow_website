import { describe, expect, it } from 'vitest';
import { bookingFallbackUrl, bookingFrameHeight, bookingFrameSrc, bookingFrameUrl, readBookingFrameEvent } from '../src/lib/booking-frame';
import { bookingUrlFor, CRM_BOOKING_ORIGIN, CRM_BOOKING_URL } from '../src/lib/booking-links';

// A /foglalas oldal a CRM-foglalót keretezi: csak a keret maga, a CRM originről méretezheti át a keretet vagy
// mozgathatja az oldalt, és a látogató kampány-paraméterei el kell hogy érjék a CRM-et.
const CRM = 'https://crm.beautyflow.pro';
const frameWindow = { name: 'crm-frame' };
const from = (data: unknown, origin = CRM, source: unknown = frameWindow) => readBookingFrameEvent({ source, origin, data }, frameWindow);

describe('bookingFrameSrc', () => {
  it('a CRM foglaló-címe beágyazott módban, egyetlen forrásból', () => {
    expect(CRM_BOOKING_URL).toBe(`${CRM}/book`);
    expect(CRM_BOOKING_ORIGIN).toBe(CRM);
    expect(bookingFrameSrc('')).toBe(`${CRM}/book?embed=1`);
  });

  it('az oldal URL-jének minden paraméterét továbbadja (utm, klikk-ID, site)', () => {
    expect(bookingFrameSrc('?gclid=abc&fbclid=d%20e&site=buda')).toBe(`${CRM}/book?embed=1&gclid=abc&fbclid=d+e&site=buda`);
  });

  it('egy bejövő embed paraméter nem kapcsolja ki a beágyazott módot', () => {
    for (const q of ['?embed=0', '?embed=', '?embed=0&embed=1&utm_source=x', '?utm_source=x&embed=false']) {
      expect(new URL(bookingFrameSrc(q)).searchParams.getAll('embed')).toEqual(['1']);
    }
  });
});

describe('bookingFallbackUrl', () => {
  it('ugyanazokat a paramétereket viszi, mint a keret, embed nélkül', () => {
    expect(bookingFallbackUrl(CRM_BOOKING_URL, '')).toBe(`${CRM}/book`);
    expect(bookingFallbackUrl(CRM_BOOKING_URL, '?site=pest&utm_source=x&gclid=1&embed=1')).toBe(`${CRM}/book?site=pest&utm_source=x&gclid=1`);
    expect(bookingFallbackUrl(CRM_BOOKING_URL, '?embed=0')).toBe(`${CRM}/book`);
  });
});

describe('readBookingFrameEvent', () => {
  it('csak a keret ablakát hiszi el, a CRM originről', () => {
    expect(from({ type: 'soborbo-booking-height', height: 812.4 })).toEqual({ kind: 'height', height: 813 });
    expect(from({ type: 'soborbo-booking-step' })).toEqual({ kind: 'step' });
    for (const o of ['https://evil.test', 'https://beautyflow.pro', 'http://crm.beautyflow.pro', 'null']) {
      expect(from({ type: 'soborbo-booking-height', height: 500 }, o)).toBeNull();
      expect(from({ type: 'soborbo-booking-step' }, o)).toBeNull();
    }
    for (const source of [{ name: 'other' }, null, undefined]) expect(readBookingFrameEvent({ source, origin: CRM, data: { type: 'soborbo-booking-step' } }, frameWindow)).toBeNull();
    expect(readBookingFrameEvent({ source: null, origin: CRM, data: { type: 'soborbo-booking-step' } }, null)).toBeNull();
  });

  it('a nem értelmes magasságot és az ismeretlen üzenetet figyelmen kívül hagyja', () => {
    for (const height of ['500', Number.NaN, Number.POSITIVE_INFINITY, 0, -10, 20001, null, undefined]) {
      expect(from({ type: 'soborbo-booking-height', height })).toBeNull();
    }
    for (const data of [null, 'soborbo-booking-step', 42, { type: 'other' }]) expect(from(data)).toBeNull();
  });
});

describe('bookingFrameHeight', () => {
  it('minden szélességen: a header alatti látható viewport, a jelentett magasság miatt sosem magasabb', () => {
    expect(bookingFrameHeight(844, 64, null)).toBe(780);
    expect(bookingFrameHeight(844, 64, 2400)).toBe(780);
    expect(bookingFrameHeight(40, 64, null)).toBe(0);
  });

  it('a rövid tartalom (a viewport alatti jelentett magasság) a tartalomra zsugorítja', () => {
    expect(bookingFrameHeight(900, 80, 500)).toBe(500);
  });
});

describe('bookingFrameUrl (inline scriptként fut az iframe után)', () => {
  it('önállóan, a forrásszövegéből újraépítve is ugyanazt adja, mint a bookingFrameSrc', () => {
    const standalone = new Function(`return (${bookingFrameUrl.toString()})`)() as typeof bookingFrameUrl;
    for (const q of ['', '?utm_source=x&gclid=1', '?embed=0&site=pest']) expect(standalone(CRM_BOOKING_URL, q)).toBe(bookingFrameSrc(q));
  });
});

describe('bookingUrlFor (link-kapcsoló)', () => {
  it('notino módban a Notino-linkek, a szalon szerint', () => {
    expect(bookingUrlFor('notino', 'buda')).toContain('notino.hu/szalonok/beautyflow?');
    expect(bookingUrlFor('notino', 'pest')).toContain('notino.hu/szalonok/beautyflow-pest?');
    expect(bookingUrlFor('notino', 'any')).toBe(bookingUrlFor('notino', 'buda'));
  });

  it('crm módban a /foglalas, a szalon-oldalakon ?site= paraméterrel', () => {
    expect(bookingUrlFor('crm', 'any')).toBe('/foglalas');
    expect(bookingUrlFor('crm', 'buda')).toBe('/foglalas?site=buda');
    expect(bookingUrlFor('crm', 'pest')).toBe('/foglalas?site=pest');
  });
});
