import { explainConnection, routeMembership, startYear } from './siteConnections';

const site = (id, extra) => ({ id, name: id, coordinates: { lat: 0, lng: 0 }, tags: [], ...extra });

const hampi = site('hampi', {
  name: 'Hampi', dynasty: 'Vijayanagara Empire', period: '1336 CE - 1646 CE', category: 'historical',
  coordinates: { lat: 15.335, lng: 76.46 }, tags: ['UNESCO Heritage', 'Hindu'],
});
const kanchi = site('kanchipuram', {
  name: 'Kanchipuram', dynasty: 'Pallava Dynasty, Chola Empire, Vijayanagara Empire', period: '4th century CE - Present',
  category: 'religious', coordinates: { lat: 12.83, lng: 79.7 }, tags: ['Temple City', 'Sapta Puri'],
});
const chidambaram = site('chidambaram', {
  name: 'Chidambaram', dynasty: 'Pallava Dynasty, Chola Empire, Vijayanagara Empire', category: 'religious',
  coordinates: { lat: 11.4, lng: 79.69 }, tags: ['Nataraja Temple'],
});
const badami = site('badami', { name: 'Badami', dynasty: 'Chalukya Dynasty', coordinates: { lat: 15.92, lng: 75.68 } });
const pattadakal = site('pattadakal', { name: 'Pattadakal', dynasty: 'Chalukya Dynasty', coordinates: { lat: 15.95, lng: 75.82 } });
const goa = site('goa-churches', { name: 'Goa churches', coordinates: { lat: 15.5, lng: 73.9 }, tags: ['Catholic'] });

test('finds a shared dynasty inside multi-dynasty text', () => {
  const link = explainConnection(hampi, kanchi);
  expect(link.linked).toBe(true);
  expect(link.primary).toBe('dynasty');
  expect(link.reasons[0].text).toMatch(/Vijayanagara Empire/);
});

test('names pilgrimage circuits, styles and distance', () => {
  const link = explainConnection(kanchi, chidambaram);
  const kinds = link.reasons.map((r) => r.kind);
  expect(kinds).toEqual(expect.arrayContaining(['dynasty', 'circuit', 'style']));
  expect(link.reasons.find((r) => r.kind === 'circuit').text).toMatch(/Pancha Bhoota Sthalam/);

  const chalukya = explainConnection(badami, pattadakal);
  expect(chalukya.reasons.find((r) => r.kind === 'nearby').text).toMatch(/about \d+ km apart/);
});

test('weak overlaps alone do not create a link', () => {
  const link = explainConnection(hampi, goa);
  expect(link.linked).toBe(false);
});

test('reads start years from varied period formats', () => {
  expect(startYear('1632 CE - 1643 CE')).toBe(1632);
  expect(startYear('3rd century BCE (with later additions)')).toBe(-300);
  expect(startYear('7th-8th century CE')).toBe(601);
  expect(startYear('Ancient times - Present')).toBeNull();
});

test('maps themed route stops to sites by name or coordinates', () => {
  const routes = [{ name: 'Temple Trail', locations: [{ name: 'Kanchipuram' }, { name: 'Somewhere', coordinates: [11.401, 79.69] }] }];
  const membership = routeMembership(routes, [kanchi, chidambaram]);
  expect(membership).toEqual({ kanchipuram: ['Temple Trail'], chidambaram: ['Temple Trail'] });
  const link = explainConnection(kanchi, chidambaram, { routesBySite: membership });
  expect(link.reasons.some((r) => r.kind === 'route')).toBe(true);
});
