// Explains why two heritage sites are linked in the knowledge graph.
// Every link carries human-readable reasons, so the graph can say *why*, not just *that*.

import { coordsOf, straightKm } from './tripPlan';

// Substring (lower-case) -> display name. Order matters only for readability.
const DYNASTIES = [
  ['mughal', 'the Mughal Empire'], ['vijayanagara', 'the Vijayanagara Empire'], ['chola', 'the Chola Empire'],
  ['pallava', 'the Pallava dynasty'], ['pandya', 'the Pandya dynasty'], ['chalukya', 'the Chalukya dynasty'],
  ['hoysala', 'the Hoysala Empire'], ['rashtrakuta', 'the Rashtrakuta dynasty'], ['eastern ganga', 'the Eastern Ganga dynasty'],
  ['gupta', 'the Gupta Empire'], ['pala empire', 'the Pala Empire'], ['maurya', 'the Mauryan Empire'],
  ['satavahana', 'the Satavahana dynasty'], ['vakataka', 'the Vakataka dynasty'], ['nayak', 'the Nayak dynasty'],
  ['maratha', 'the Maratha kingdom'], ['sikh', 'the Sikh Gurus and Sikh Empire'], ['british', 'British rule'],
  ['portuguese', 'Portuguese rule'], ['delhi sultanate', 'the Delhi Sultanate'], ['kakatiya', 'the Kakatiya dynasty'],
  ['chandela', 'the Chandela dynasty'], ['rajput', 'Rajput kingdoms'], ['wodeyar', 'the Wodeyar dynasty'],
  ['gajapati', 'the Gajapati dynasty'], ['setupati', 'the Setupati kings'],
  ['qutb shahi', 'the Qutb Shahi dynasty'], ['chaulukya', 'the Chaulukya (Solanki) dynasty'],
  ['bhati', 'the Bhati Rajputs'], ['mewar', 'the Mewar kingdom'], ['kalachuri', 'the Kalachuri dynasty'],
];

// Architectural styles, assigned per site because tags are inconsistent.
const STYLE_NAMES = {
  dravidian: 'Dravidian temple architecture',
  nagara: 'the Nagara (north Indian) temple style',
  vesara: 'the Vesara (Deccan) temple style',
  'rock-cut': 'rock-cut architecture',
  'indo-islamic': 'Indo-Islamic architecture',
  rajput: 'Rajput palace architecture',
  vijayanagara: 'Vijayanagara architecture',
  colonial: 'colonial-era architecture',
  'indo-saracenic': 'the Indo-Saracenic style',
  stupa: 'early Buddhist stupa architecture',
};

const SITE_STYLES = {
  'taj-mahal': ['indo-islamic'], 'qutub-minar': ['indo-islamic'],
  'red-fort': ['indo-islamic'], 'humayuns-tomb': ['indo-islamic'], 'fatehpur-sikri': ['indo-islamic'],
  golconda: ['indo-islamic'], charminar: ['indo-islamic'],
  jaipur: ['rajput'], udaipur: ['rajput'], chittorgarh: ['rajput'], jaisalmer: ['rajput'],
  'india-gate': ['colonial'], elephanta: ['rock-cut'], sarnath: ['stupa'],
  somnath: ['nagara'], dwarkadhish: ['nagara'], 'rani-ki-vav': ['nagara'], kanyakumari: ['dravidian'],
  hampi: ['vijayanagara'], lepakshi: ['vijayanagara'],
  khajuraho: ['nagara'], konark: ['nagara'], puri: ['nagara'],
  ajanta: ['rock-cut'], ellora: ['rock-cut'], badami: ['rock-cut', 'vesara'],
  mahabalipuram: ['rock-cut', 'dravidian'], pattadakal: ['vesara', 'dravidian', 'nagara'],
  'belur-halebidu': ['vesara'],
  thanjavur: ['dravidian'], madurai: ['dravidian'], kanchipuram: ['dravidian'], chidambaram: ['dravidian'],
  thiruvannamalai: ['dravidian'], rameshwaram: ['dravidian'], tirupati: ['dravidian'],
  'sanchi-stupa': ['stupa'],
  'goa-churches': ['colonial'], 'victoria-memorial': ['colonial', 'indo-saracenic'], 'patna-golghar': ['colonial'],
  'mysore-palace': ['indo-saracenic'],
};

// Named pilgrimage and travel circuits that several sites belong to.
const CIRCUITS = [
  { name: 'Char Dham', text: 'the Char Dham, the four holiest Hindu pilgrimage abodes', sites: ['puri', 'rameshwaram', 'dwarkadhish'] },
  { name: 'Pancha Bhoota Sthalam', text: 'the Pancha Bhoota Sthalam, five Shiva temples for the five elements', sites: ['kanchipuram', 'thiruvannamalai', 'chidambaram'] },
  { name: 'Jyotirlinga', text: 'the twelve Jyotirlinga shrines of Shiva', sites: ['rameshwaram', 'varanasi', 'somnath'] },
  { name: 'Sapta Puri', text: 'the Sapta Puri, seven sacred cities of Hinduism', sites: ['varanasi', 'kanchipuram', 'dwarkadhish'] },
  { name: 'Buddhist circuit', text: 'the Buddhist circuit of places linked to the Buddha’s life and teaching', sites: ['bodh-gaya', 'varanasi', 'nalanda', 'sarnath'] },
  { name: 'Golden Triangle', text: 'the Golden Triangle tour of Delhi, Agra and Jaipur', sites: ['qutub-minar', 'red-fort', 'humayuns-tomb', 'india-gate', 'taj-mahal', 'fatehpur-sikri', 'jaipur'] },
  { name: 'Hill Forts of Rajasthan', text: 'the Hill Forts of Rajasthan, a UNESCO group of Rajput strongholds', sites: ['chittorgarh', 'jaisalmer', 'jaipur'] },
  { name: 'Ramayana trail', text: 'places tied to the Ramayana epic', sites: ['rameshwaram', 'hampi', 'lepakshi', 'kanyakumari'] },
];

const RIVERS = [['Brahmaputra', /brahmaputra/], ['Ganges', /ganges|\bganga\b/], ['Tungabhadra', /tungabhadra/], ['Kaveri', /kaveri|cauvery/]];

const FAITHS = [
  ['Sikh', /sikh|gurdwara/],
  ['Buddhist', /buddh|stupa|enlightenment/],
  ['Jain', /\bjain/],
  ['Christian', /catholic|church|basilica|christian/],
  ['Hindu', /hindu|shiva|vishnu|jyotirlinga|char dham|jagannath|venkateswara|nataraja|meenakshi|arunachala|surya|sun temple|veerabhadra|gopuram|ganges/],
];

// Weights: a link needs at least one reason of weight >= STRONG to be drawn.
const WEIGHT = { dynasty: 0.8, circuit: 0.8, river: 0.6, route: 0.6, style: 0.6, nearby: 0.5, faith: 0.5, era: 0.3, broadFaith: 0.2, category: 0.15, unesco: 0.15 };
export const STRONG = 0.5;
const NEARBY_KM = 150;

// Dynasties named in a site's record, in the order the record lists them (the first is the main one).
// Natural sites are not "shaped" by a dynasty, so they get none.
const dynastiesOf = (site) => {
  if (site.category === 'natural') return [];
  const text = (site.dynasty || '').toLowerCase();
  return DYNASTIES
    .map(([key, name]) => ({ name, at: text.indexOf(key) }))
    .filter((d) => d.at >= 0)
    .sort((x, y) => x.at - y.at)
    .map((d) => d.name);
};

// A shared dynasty is a real link only when it is the main one for at least one of the two sites
// (so a city that merely passed through Mughal or British hands is not tied to every Mughal monument).
// British rule touched so much that it must be the main story of both.
const sharedDynastiesOf = (a, b) => {
  const da = dynastiesOf(a);
  const db = dynastiesOf(b);
  return da.filter((d) => db.includes(d)).filter((d) => (
    d === 'British rule' ? da[0] === d && db[0] === d : da[0] === d || db[0] === d
  ));
};

const textOf = (site) => [site.name, site.description, ...(site.tags || [])].join(' ').toLowerCase();

const faithsOf = (site) => FAITHS.filter(([, re]) => re.test(textOf(site))).map(([name]) => name);

const isUnesco = (site) => (site.tags || []).some((t) => /unesco(?! candidate)/i.test(t));

/** Rough start year: '1632 CE - 1643 CE' -> 1632, '3rd century BCE' -> -300, '7th-8th century CE' -> 601. */
export const startYear = (period = '') => {
  const first = period.split(/\s[-–]\s/)[0];
  const century = first.match(/(\d{1,2})(?:st|nd|rd|th)(?:-\d{1,2}(?:st|nd|rd|th))?\s*century\s*(BCE|BC)?/i);
  if (century) {
    const n = parseInt(century[1], 10);
    return century[2] ? -n * 100 : (n - 1) * 100 + 1;
  }
  const year = first.match(/(\d{3,4})\s*(BCE|BC)?/i);
  if (year) return year[2] ? -parseInt(year[1], 10) : parseInt(year[1], 10);
  return null;
};

const periodStart = (period = '') => period.split(/\s[-–]\s/)[0].replace(/\s*\(.*?\)\s*/g, '').trim();

/** Which themed routes each site lies on: { siteId: [routeName] }. Matches stops by name or within 10 km. */
export const routeMembership = (routes = [], sites = []) => {
  const membership = {};
  routes.forEach((route) => {
    (route.locations || []).forEach((stop) => {
      const name = (stop.name || '').toLowerCase();
      const c = coordsOf(stop);
      const site = sites.find((s) => s.name?.toLowerCase() === name)
        || (c && sites.find((s) => { const sc = coordsOf(s); return sc && straightKm(c, sc) < 10; }));
      if (!site) return;
      membership[site.id] = membership[site.id] || [];
      if (!membership[site.id].includes(route.name)) membership[site.id].push(route.name);
    });
  });
  return membership;
};

const listText = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** Reasons two sites are connected, strongest first, plus an overall strength (0-1). */
export const explainConnection = (a, b, { routesBySite = {} } = {}) => {
  const reasons = [];
  const add = (kind, weight, text) => reasons.push({ kind, weight, text });

  const sharedDynasties = sharedDynastiesOf(a, b);
  if (sharedDynasties.length) add('dynasty', WEIGHT.dynasty, `Both were shaped by ${listText(sharedDynasties)}.`);

  CIRCUITS.filter((c) => c.sites.includes(a.id) && c.sites.includes(b.id))
    .forEach((c) => add('circuit', WEIGHT.circuit, `Both belong to ${c.text}.`));

  RIVERS.filter(([, re]) => re.test(textOf(a)) && re.test(textOf(b)))
    .forEach(([river]) => add('river', WEIGHT.river, `Both stand on the sacred ${river} river.`));

  const sharedRoutes = (routesBySite[a.id] || []).filter((r) => (routesBySite[b.id] || []).includes(r));
  if (sharedRoutes.length) add('route', WEIGHT.route, `Both are stops on the ${listText(sharedRoutes)} route.`);

  const stylesB = SITE_STYLES[b.id] || [];
  const sharedStyles = (SITE_STYLES[a.id] || []).filter((s) => stylesB.includes(s));
  if (sharedStyles.length) add('style', WEIGHT.style, `Both are examples of ${listText(sharedStyles.map((s) => STYLE_NAMES[s]))}.`);

  const faithsB = faithsOf(b);
  const sharedFaiths = faithsOf(a).filter((f) => faithsB.includes(f));
  const specificFaiths = sharedFaiths.filter((f) => f !== 'Hindu');
  if (specificFaiths.length) add('faith', WEIGHT.faith, `Both are ${listText(specificFaiths)} sacred sites.`);
  else if (sharedFaiths.length) add('faith', WEIGHT.broadFaith, 'Both are Hindu sacred sites.');

  const ca = coordsOf(a);
  const cb = coordsOf(b);
  if (ca && cb) {
    const km = Math.round(straightKm(ca, cb));
    if (km <= NEARBY_KM) add('nearby', WEIGHT.nearby, `They are only about ${km} km apart, easy to visit together.`);
  }

  const ya = startYear(a.period);
  const yb = startYear(b.period);
  if (ya !== null && yb !== null && Math.abs(ya - yb) <= 100) {
    add('era', WEIGHT.era, `Both date from the same era: ${a.name} from ${periodStart(a.period)}, ${b.name} from ${periodStart(b.period)}.`);
  }

  if (a.category && a.category === b.category) add('category', WEIGHT.category, `Both are ${a.category} sites.`);
  if (isUnesco(a) && isUnesco(b)) add('unesco', WEIGHT.unesco, 'Both are UNESCO World Heritage Sites.');

  reasons.sort((x, y) => y.weight - x.weight);
  const strength = Math.min(1, reasons.reduce((sum, r) => sum + r.weight, 0) / 1.6);
  const linked = reasons.some((r) => r.weight >= STRONG);
  return { reasons, strength, linked, primary: reasons[0]?.kind || null };
};
