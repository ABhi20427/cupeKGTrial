// Turns an ordered list of stops into a dated, day-by-day trip with travel legs
// and warnings (closed days, off-season months, very long drives).

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// Legs longer than this get their own travel day; shorter ones happen on the morning of arrival.
export const SAME_DAY_TRAVEL_HOURS = 5;
export const LONG_LEG_HOURS = 9;

// Straight-line distance understates real routes; these factors and speeds are rough averages for India.
const MODES = {
  car: { label: 'by road', factor: 1.3, speed: 50, overhead: 0 },
  bus: { label: 'by bus', factor: 1.3, speed: 40, overhead: 0.5 },
  train: { label: 'by train', factor: 1.25, speed: 55, overhead: 1 },
  flight: { label: 'by air', factor: 1, speed: 650, overhead: 3 }, // check-in and airport transfers
};

const toRad = (deg) => (deg * Math.PI) / 180;

export const coordsOf = (place) => {
  const c = place?.coordinates;
  if (!c) return null;
  const [lat, lng] = Array.isArray(c) ? c : [c.lat, c.lng];
  return Number.isFinite(+lat) && Number.isFinite(+lng) ? { lat: +lat, lng: +lng } : null;
};

export const straightKm = (a, b) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// Pick the mode actually used for one leg. Flights only make sense for long hops.
const resolveMode = (requested, km) => {
  if (requested === 'mixed') return km < 300 ? 'car' : km < 1000 ? 'train' : 'flight';
  if (requested === 'flight' && km < 400) return 'car';
  return MODES[requested] ? requested : 'car';
};

export const estimateLeg = (from, to, requestedMode = 'car') => {
  const a = coordsOf(from);
  const b = coordsOf(to);
  if (!a || !b) return null;
  const km = straightKm(a, b);
  const mode = resolveMode(requestedMode, km);
  const m = MODES[mode];
  const distanceKm = Math.round(km * m.factor);
  const hours = Math.max(0.25, Math.round(((distanceKm / m.speed) + m.overhead) * 4) / 4);
  return { from: from.name, to: to.name, mode, modeLabel: m.label, distanceKm, hours };
};

export const formatHours = (hours) => {
  const h = Math.floor(hours);
  const min = Math.round((hours - h) * 60);
  if (h === 0) return `${min} min`;
  return min ? `${h} h ${min} min` : `${h} h`;
};

export const describeMonths = (months = []) => {
  if (!months.length) return '';
  if (months.length >= 12) return 'all year';
  return `${MONTHS[months[0] - 1]} to ${MONTHS[months[months.length - 1] - 1]}`;
};

const addDays = (date, n) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + n);
  return d;
};

/** 'YYYY-MM-DD' -> local Date (no timezone shift). */
export const parseDateInput = (value) => {
  const [y, m, d] = (value || '').split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

export const toDateInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const formatDate = (date) =>
  `${WEEKDAYS[date.getDay()].slice(0, 3)} ${date.getDate()} ${MONTHS[date.getMonth()]}`;

/** Match a route stop (which may carry only a name and coordinates) to a full site record. */
export const resolveSite = (stop, sites = []) => {
  if (stop.id) {
    const byId = sites.find((s) => s.id === stop.id);
    if (byId) return { ...byId, ...stop, ...byId };
  }
  const name = (stop.name || '').toLowerCase();
  const byName = sites.find((s) => s.name?.toLowerCase() === name);
  if (byName) return { ...stop, ...byName };
  const c = coordsOf(stop);
  if (c) {
    const near = sites.find((s) => {
      const sc = coordsOf(s);
      return sc && straightKm(c, sc) < 10;
    });
    if (near) return { ...stop, ...near };
  }
  return stop;
};

/**
 * stops: [{ id, name, coordinates, days, closedOn, bestMonths, openingHours, visitNote }]
 * Returns { days, stops, legs, totalDays, totalKm, travelHours, conflicts }.
 */
export const buildTripPlan = (stops, { startDate, mode = 'car' } = {}) => {
  const start = startDate || addDays(new Date(), 14);
  const days = [];
  const legs = [];
  const stopSummaries = [];
  let dayIndex = 0;
  let conflicts = 0;

  stops.forEach((stop, i) => {
    const stayDays = Math.max(1, stop.days || 1);
    let leg = null;

    if (i > 0) {
      leg = estimateLeg(stops[i - 1], stop, mode);
      if (leg) {
        legs.push(leg);
        if (leg.hours > SAME_DAY_TRAVEL_HOURS) {
          const date = addDays(start, dayIndex);
          const warnings = [];
          if (leg.hours > LONG_LEG_HOURS && leg.mode !== 'flight') {
            warnings.push({
              kind: 'long-leg',
              text: `About ${formatHours(leg.hours)} ${leg.modeLabel}. Consider a train or a flight for this stretch.`,
            });
          }
          days.push({ number: dayIndex + 1, date, kind: 'travel', leg, warnings });
          dayIndex += 1;
          leg = { ...leg, ownDay: true };
        }
      }
    }

    const closed = stop.closedOn || [];
    const stopDays = [];
    for (let d = 0; d < stayDays; d += 1) {
      const date = addDays(start, dayIndex);
      const weekday = WEEKDAYS[date.getDay()];
      const isClosed = closed.includes(weekday);
      const morningLeg = d === 0 && leg && !leg.ownDay ? leg : null;
      const entry = {
        number: dayIndex + 1, date, kind: 'explore', stop, dayAtStop: d + 1,
        leg: morningLeg, isClosed, warnings: [],
      };
      days.push(entry);
      stopDays.push(entry);
      dayIndex += 1;
    }

    // Closed-day warnings: say which other day at this stop works, if any.
    const openDays = stopDays.filter((d) => !d.isClosed);
    stopDays.filter((d) => d.isClosed).forEach((d) => {
      conflicts += openDays.length ? 0 : 1;
      const weekday = WEEKDAYS[d.date.getDay()];
      d.warnings.push({
        kind: 'closed',
        text: openDays.length
          ? `${stop.name} is closed on ${weekday}s. See it on day ${openDays[0].number} instead.`
          : `${stop.name} is closed on ${weekday}s, the only day you are here. Add a day or move your start date.`,
      });
    });

    // Season warning on the first day at the stop.
    const months = stop.bestMonths || [];
    const arrivalMonth = stopDays[0].date.getMonth() + 1;
    const inSeason = !months.length || months.includes(arrivalMonth);
    if (!inSeason) {
      stopDays[0].warnings.push({
        kind: 'season',
        text: `${FULL_MONTHS[arrivalMonth - 1]} is outside the best season for ${stop.name} (${describeMonths(months)}).`,
      });
    }

    stopSummaries.push({ stop, firstDay: stopDays[0].number, stayDays, inSeason });
  });

  const totalKm = legs.reduce((sum, l) => sum + l.distanceKm, 0);
  const travelHours = legs.reduce((sum, l) => sum + l.hours, 0);
  return { days, stops: stopSummaries, legs, totalDays: dayIndex, totalKm, travelHours, conflicts, startDate: start };
};

/** Days (0-6 ahead) by which moving the start date removes every unavoidable closure, or null. */
export const suggestStartShift = (stops, options) => {
  const base = buildTripPlan(stops, options);
  if (base.conflicts === 0) return null;
  for (let shift = 1; shift <= 6; shift += 1) {
    const plan = buildTripPlan(stops, { ...options, startDate: addDays(base.startDate, shift) });
    if (plan.conflicts === 0) return shift;
  }
  return null;
};

export { addDays };
