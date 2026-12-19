// Builds a personalised heritage route from the sites in the knowledge graph.
//
// 1. Score every site against the traveller's preferences (interests, eras, dynasties,
//    season of travel, crowds, physical effort, activities).
// 2. Choose and order stops by cheapest insertion: repeatedly add the site that brings the
//    most value per extra day, measuring days with the same buildTripPlan the trip panel uses
//    (so the plan the panel shows fits the days asked for), then tidy the order with 2-opt.
// 3. Return the route shape the map and trip panel expect.

import { buildTripPlan, coordsOf, estimateLeg, parseDateInput, straightKm, SAME_DAY_TRAVEL_HOURS } from './tripPlan';

const SAME_PLACE_KM = 3;    // e.g. Golden Temple and Amritsar: one visit, not two stops
const SAME_CITY_KM = 20;    // more sites in one city are worth progressively less
const SAME_CITY_DECAY = 0.6;
const KM_PER_HOUR_OF_EFFORT = 500; // long hops tire people even when a flight makes them quick

// Sites big enough to fill two days.
const SPRAWLING = new Set(['taj-mahal', 'varanasi', 'hampi', 'jaipur', 'udaipur', 'khajuraho', 'sundarbans', 'kaziranga']);
// Famous for long queues and dense crowds.
const CROWDED = new Set(['taj-mahal', 'red-fort', 'qutub-minar', 'india-gate', 'lotus-temple', 'golden-temple',
  'amritsar', 'tirupati', 'varanasi', 'jaipur', 'puri', 'madurai', 'mysore-palace', 'charminar']);
// Lots of steps, climbing or walking.
const STRENUOUS = new Set(['chittorgarh', 'golconda', 'ajanta', 'ellora', 'elephanta', 'hampi', 'badami',
  'jaisalmer', 'thiruvannamalai']);

export const INTEREST_LABELS = {
  historical: 'Historical Sites',
  religious: 'Religious Places',
  architectural: 'Architecture',
  cultural: 'Cultural Heritage',
  archaeological: 'Archaeological Sites',
  royal_heritage: 'Royal Heritage',
  ancient_temples: 'Ancient Temples',
  forts_palaces: 'Forts & Palaces',
  unesco_sites: 'UNESCO Sites',
};

// Words that mark a site as matching an interest, checked against its tags, category, name and description.
const INTEREST_WORDS = {
  historical: ['historical', 'history', 'heritage', 'monument', 'empire', 'kingdom', 'dynasty', 'ruins', 'fort', 'palace'],
  religious: ['religious', 'temple', 'church', 'mosque', 'gurdwara', 'monastery', 'stupa', 'shrine', 'sacred', 'holy', 'pilgrimage', 'spiritual', 'jyotirlinga', 'char dham'],
  architectural: ['architecture', 'architectural', 'palace', 'fort', 'minaret', 'dome', 'mausoleum', 'rock-cut', 'carving', 'sculpture', 'stepwell', 'gopuram'],
  cultural: ['cultural', 'culture', 'tradition', 'festival', 'music', 'dance', 'craft', 'silk', 'art', 'living'],
  archaeological: ['archaeolog', 'ruins', 'excavat', 'ancient', 'cave', 'stupa', 'rock-cut'],
  royal_heritage: ['royal', 'palace', 'king', 'emperor', 'maharaja', 'sultan', 'rajput', 'court'],
  ancient_temples: ['temple'],
  forts_palaces: ['fort', 'palace', 'citadel'],
  unesco_sites: ['unesco'],
};

// Activities: which words in a site's text suggest it is good for one.
const ACTIVITY_WORDS = {
  festivals: ['festival', 'dussehra', 'dasara', 'rath yatra', 'aarti', 'deepam', 'utsav', 'mela'],
  local_food: ['food', 'cuisine', 'kitchen', 'langar'],
  crafts: ['craft', 'silk', 'weav', 'carving', 'inlay'],
  music: ['music'],
  dance: ['dance'],
  markets: ['market', 'bazaar'],
};

export const ERAS = [
  { id: 'ancient', label: 'Ancient', note: 'before 600 CE', from: -Infinity, to: 600 },
  { id: 'early-medieval', label: 'Early medieval', note: '600–1200', from: 600, to: 1200 },
  { id: 'medieval', label: 'Medieval', note: '1200–1526', from: 1200, to: 1526 },
  { id: 'mughal', label: 'Mughal era', note: '1526–1757', from: 1526, to: 1757 },
  { id: 'colonial', label: 'Colonial', note: '1757–1947', from: 1757, to: 1947 },
  { id: 'modern', label: 'Modern', note: 'after 1947', from: 1947, to: Infinity },
];

const lower = (v) => String(v || '').toLowerCase();

/** The year a site's story starts, read from its period text ("3rd century BCE - ...", "1632 CE"). */
export const startYear = (period) => {
  const text = lower(period);
  if (!text) return null;
  const range = text.match(/^\D*?(\d{1,2})(?:st|nd|rd|th)\s*[-–]\s*\d{1,2}(?:st|nd|rd|th)\s+century\s*(bce|bc)?/);
  if (range) return range[2] ? -(Number(range[1]) * 100) : (Number(range[1]) - 1) * 100;
  const first = text.split(/\s[-–]\s|\bto\b/)[0];
  const century = first.match(/(\d{1,2})(?:st|nd|rd|th)(?:\s*[-–]\s*\d{1,2}(?:st|nd|rd|th))?\s+century\s*(bce|bc)?/);
  if (century) {
    const n = Number(century[1]);
    return century[2] ? -(n * 100) : (n - 1) * 100;
  }
  const year = first.match(/(\d{3,4})\s*(bce|bc)?/);
  if (year) return year[2] ? -Number(year[1]) : Number(year[1]);
  if (/ancient|mythological/.test(first)) return -500;
  return null;
};

export const eraOf = (site) => {
  const y = startYear(site.period);
  return y === null ? null : ERAS.find((e) => y >= e.from && y < e.to)?.id || null;
};

/** Dynasty names split out of strings like "Pallava Dynasty, Chola Empire, Vijayanagara Empire". */
export const dynastiesOf = (site) =>
  String(site.dynasty || '')
    .replace(/\([^)]*\)/g, '')
    .split(/,|\band\b|\//)
    .map((d) => d.trim().replace(/\s+(dynasty|empire|kingdom|rule|kings)$/i, '').trim())
    .map((d) => (/^british/i.test(d) ? 'British' : d))
    .filter((d) => d && !/^(various|modern india|later dynasties)/i.test(d));

/** Eras present in the data, for the preferences form. */
export const eraOptions = (locations = []) => {
  const present = new Set(locations.map(eraOf).filter(Boolean));
  return ERAS.filter((e) => present.has(e.id));
};

/** Dynasties that appear at two or more sites, most common first. */
export const dynastyOptions = (locations = [], min = 2) => {
  const counts = new Map();
  locations.forEach((site) => {
    new Set(dynastiesOf(site).map((d) => d.toLowerCase())).forEach((key) => {
      const label = dynastiesOf(site).find((d) => d.toLowerCase() === key);
      const entry = counts.get(key) || { label, count: 0 };
      entry.count += 1;
      counts.set(key, entry);
    });
  });
  return [...counts.values()]
    .filter((e) => e.count >= min)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((e) => e.label);
};

const siteText = (site) => ({
  tags: (site.tags || []).map(lower).join(' | '),
  category: lower(site.category),
  name: lower(site.name),
  description: lower(site.description),
  rich: lower([site.description, site.history, ...(site.culturalFacts || []), ...(site.tags || [])].join(' ')),
});

/** 0..1: how strongly a site matches one interest. */
const interestStrength = (text, interest) => {
  const words = INTEREST_WORDS[interest] || [lower(interest).replace(/_/g, ' ')];
  let best = 0;
  words.forEach((w) => {
    if (text.tags.includes(w) || text.category.includes(w)) best = Math.max(best, 1);
    else if (text.name.includes(w)) best = Math.max(best, 0.9);
    else if (text.description.includes(w)) best = Math.max(best, 0.7);
  });
  return best;
};

/** Score one site against the preferences. Returns { score, reasons } or null when it does not qualify. */
export const scoreSite = (site, prefs) => {
  const text = siteText(site);
  const reasons = [];
  const interests = prefs.interests || [];
  let score = 1;

  if (interests.length) {
    const strengths = interests.map((i) => interestStrength(text, i));
    const matched = interests.filter((_, k) => strengths[k] > 0);
    if (!matched.length) return null;
    // Matching several interests beats matching one strongly.
    score = strengths.reduce((a, b) => a + b, 0) / interests.length + 0.5 * Math.max(...strengths);
    reasons.push(matched.map((i) => INTEREST_LABELS[i] || i).join(', '));
  }

  const eras = prefs.preferred_periods || [];
  if (eras.length) {
    const era = eraOf(site);
    if (eras.includes(era)) {
      score += 0.6;
      reasons.push(ERAS.find((e) => e.id === era).label);
    } else {
      score -= 0.3;
    }
  }

  const wanted = (prefs.preferred_dynasties || []).map(lower);
  if (wanted.length) {
    const has = dynastiesOf(site).map(lower);
    const hit = has.find((d) => wanted.some((w) => d.includes(w) || w.includes(d)));
    if (hit) {
      score += 0.6;
      reasons.push(dynastiesOf(site).find((d) => lower(d) === hit));
    } else {
      score -= 0.3;
    }
  }

  const start = parseDateInput(prefs.start_date);
  const months = site.bestMonths || [];
  if (start && months.length) {
    if (months.includes(start.getMonth() + 1)) {
      score += 0.2;
      reasons.push('in season');
    } else {
      score -= 0.4;
    }
  }

  if (prefs.crowd_preference === 'low' && CROWDED.has(site.id)) score -= 0.5;
  if (prefs.crowd_preference === 'high' && CROWDED.has(site.id)) score += 0.2;
  const easy = prefs.physical_difficulty_preference === 'easy' || prefs.accessibility_required;
  if (easy && STRENUOUS.has(site.id)) score -= 0.6;
  if (prefs.physical_difficulty_preference === 'difficult' && STRENUOUS.has(site.id)) score += 0.2;

  (prefs.cultural_activities || []).forEach((activity) => {
    if ((ACTIVITY_WORDS[activity] || []).some((w) => text.rich.includes(w))) {
      score += 0.2;
      reasons.push(activity.replace('_', ' '));
    }
  });

  if (text.tags.includes('unesco')) score += 0.1;
  return { score: Math.max(score, 0.05), reasons };
};

const stayDays = (site) => (SPRAWLING.has(site.id) ? 2 : 1);

export class UltraAccurateRoutePlanner {
  constructor(locations, routes) {
    this.locations = (locations || []).filter((s) => coordsOf(s));
    this.routes = routes || [];
  }

  /** Plan a route. Throws an Error with a message fit to show the traveller when nothing fits. */
  createUltraAccurateRoute(preferences = {}) {
    const prefs = { ...preferences };
    const maxDays = Math.max(1, Math.min(30, Number(prefs.max_travel_days) || 7));
    const mode = prefs.transport_mode || 'car';
    const start = prefs.start_location && Number.isFinite(+prefs.start_location.lat)
      ? { lat: +prefs.start_location.lat, lng: +prefs.start_location.lng }
      : null;

    let candidates = this.locations
      .map((site) => ({ site, ...(scoreSite(site, prefs) || { score: 0 }) }))
      .filter((c) => c.score > 0);
    if (!candidates.length) {
      throw new Error('No sites match those interests. Try choosing another interest.');
    }

    if (start && prefs.max_distance_km) {
      const limit = Number(prefs.max_distance_km);
      const within = candidates.filter((c) => straightKm(start, coordsOf(c.site)) <= limit);
      if (!within.length) {
        const nearest = Math.min(...candidates.map((c) => straightKm(start, coordsOf(c.site))));
        throw new Error(`No matching sites within ${limit} km of your start. The nearest is about ${Math.ceil(nearest / 50) * 50} km away; raise the distance limit or start from anywhere.`);
      }
      candidates = within;
    }

    const stops = this.chooseStops(candidates, { maxDays, mode, start, startDate: parseDateInput(prefs.start_date) });
    if (!stops.length) {
      throw new Error(`${maxDays} ${maxDays === 1 ? 'day is' : 'days are'} not enough to reach a matching site. Add a day or start somewhere else.`);
    }
    return this.toRoute(stops, { prefs, maxDays, mode, start });
  }

  // ---------------------------------------------------------------- choosing

  /** Days the trip takes: the trip panel's own count, plus a travel day to reach the first stop if it is far. */
  daysFor(sequence, { mode, start, startDate }) {
    if (!sequence.length) return 0;
    const stops = sequence.map((c) => ({ ...c.site, days: c.days }));
    let days = buildTripPlan(stops, { startDate: startDate || undefined, mode }).totalDays;
    if (start) {
      const first = estimateLeg({ name: 'Start', coordinates: start }, stops[0], mode);
      if (first && first.hours > SAME_DAY_TRAVEL_HOURS) days += 1;
    }
    return days;
  }

  /** Hours on the road, plus a distance term so a long flight is not treated as free. */
  travelHours(sequence, { mode, start }) {
    let hours = 0;
    let prev = start ? { name: 'Start', coordinates: start } : null;
    sequence.forEach((c) => {
      if (prev) {
        const leg = estimateLeg(prev, c.site, mode);
        if (leg) hours += leg.hours + (leg.mode === 'flight' ? leg.distanceKm / KM_PER_HOUR_OF_EFFORT : 0);
      }
      prev = c.site;
    });
    return hours;
  }

  /** A site's worth given what is already chosen: the second site in a city counts for less. */
  worth(candidate, chosen) {
    const here = coordsOf(candidate.site);
    let nearby = 0;
    for (const c of chosen) {
      const km = straightKm(here, coordsOf(c.site));
      if (km <= SAME_PLACE_KM) return 0;
      if (km <= SAME_CITY_KM) nearby += 1;
    }
    return candidate.score * SAME_CITY_DECAY ** nearby;
  }

  seed(candidates, ctx) {
    if (ctx.start) return null;
    // No start: begin in the area where good matches cluster, at its best site.
    const density = (c) => candidates.reduce(
      (sum, o) => sum + o.score / (1 + straightKm(coordsOf(c.site), coordsOf(o.site)) / 150), 0);
    const anchor = candidates.reduce((best, c) => (density(c) > density(best) ? c : best));
    const around = candidates.filter((c) => straightKm(coordsOf(c.site), coordsOf(anchor.site)) <= SAME_CITY_KM);
    return around.reduce((best, c) => (c.score > best.score ? c : best));
  }

  chooseStops(candidates, ctx) {
    const pool = candidates.map((c) => ({ ...c }));
    let route = [];
    const first = this.seed(pool, ctx);
    if (first) {
      const days = Math.min(stayDays(first.site), ctx.maxDays);
      route = [{ ...first, days }];
    }

    // Cheapest insertion: add whichever site gives the most worth per extra day (and per hour on the road).
    for (let round = 0; round < 3; round += 1) {
      let added = true;
      while (added) {
        added = false;
        const usedDays = this.daysFor(route, ctx);
        const usedHours = this.travelHours(route, ctx);
        let best = null;
        for (const c of pool) {
          if (route.some((r) => r.site.id === c.site.id)) continue;
          const worth = this.worth(c, route);
          if (worth <= 0) continue;
          const options = stayDays(c.site) > 1 ? [stayDays(c.site), 1] : [1];
          for (const days of options) {
            for (let pos = 0; pos <= route.length; pos += 1) {
              const next = [...route.slice(0, pos), { ...c, days }, ...route.slice(pos)];
              const totalDays = this.daysFor(next, ctx);
              if (totalDays > ctx.maxDays) continue;
              const extraDays = Math.max(totalDays - usedDays, 0.5);
              const extraHours = Math.max(this.travelHours(next, ctx) - usedHours, 0);
              const value = (worth * (days / stayDays(c.site)) ** 0.5) / (extraDays + extraHours / 4);
              if (!best || value > best.value) best = { value, next };
            }
          }
        }
        if (best) {
          route = best.next;
          added = true;
        }
      }
      const shorter = this.twoOpt(route, ctx);
      if (shorter === route) break;
      route = shorter; // a tighter order may free a day for one more stop
    }
    return route;
  }

  /** Reverse segments while that shortens time on the road; the first stop stays fixed when there is no start point. */
  twoOpt(route, ctx) {
    if (route.length < 3) return route;
    let best = route;
    let bestHours = this.travelHours(best, ctx);
    let improved = true;
    let changed = false;
    const from = ctx.start ? 0 : 1;
    while (improved) {
      improved = false;
      for (let i = from; i < best.length - 1; i += 1) {
        for (let j = i + 1; j < best.length; j += 1) {
          const next = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
          const hours = this.travelHours(next, ctx);
          if (hours < bestHours - 0.01 && this.daysFor(next, ctx) <= ctx.maxDays) {
            best = next;
            bestHours = hours;
            improved = true;
            changed = true;
          }
        }
      }
    }
    return changed ? best : route;
  }

  // ------------------------------------------------------------------ output

  toRoute(stops, { prefs, maxDays, mode, start }) {
    const totalDays = this.daysFor(stops, { mode, start, startDate: parseDateInput(prefs.start_date) });
    const legs = stops.slice(1).map((c, i) => estimateLeg(stops[i].site, c.site, mode)).filter(Boolean);
    const totalKm = legs.reduce((sum, l) => sum + l.distanceKm, 0);
    const interests = (prefs.interests || []).map((i) => INTEREST_LABELS[i] || i);
    const spare = Math.max(0, maxDays - totalDays);
    let notice = null;
    if (spare >= 2) {
      notice = start && prefs.max_distance_km
        ? `Only ${stops.length} matching ${stops.length === 1 ? 'site is' : 'sites are'} within ${prefs.max_distance_km} km of your start, so this plan uses ${totalDays} of your ${maxDays} days. Raise the distance limit or add interests to fill the rest.`
        : `This plan uses ${totalDays} of your ${maxDays} days; the rest would mean long journeys to reach more matching sites. Add interests or travel by train or air to see more.`;
    }
    const name = interests.length
      ? `${interests.slice(0, 2).join(' & ')} route`
      : 'Your heritage route';

    return {
      id: `planned-${Date.now()}`,
      name,
      description: `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} over ${totalDays} ${totalDays === 1 ? 'day' : 'days'}, about ${totalKm.toLocaleString()} km between stops`,
      color: '#2196F3',
      path: stops.map((c) => {
        const p = coordsOf(c.site);
        return [p.lat, p.lng];
      }),
      locations: stops.map((c) => {
        const p = coordsOf(c.site);
        return {
          id: c.site.id,
          name: c.site.name,
          coordinates: [p.lat, p.lng],
          description: c.site.description || 'Cultural heritage site',
          days: c.days,
          why: c.reasons?.length ? `Matches ${c.reasons.join(' · ')}` : '',
        };
      }),
      transportMode: mode,
      startDate: prefs.start_date || null,
      maxDays,
      notice,
      summary: {
        stops: stops.length,
        totalDays,
        spareDays: spare,
        totalKm,
        matchingSites: this.locations.length,
      },
    };
  }
}

export default UltraAccurateRoutePlanner;
