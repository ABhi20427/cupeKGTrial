import {
  UltraAccurateRoutePlanner, dynastyOptions, eraOf, scoreSite, startYear,
} from './enhancedRoutePlanner';
import { buildTripPlan, parseDateInput } from './tripPlan';

const site = (id, name, lat, lng, extra = {}) => ({
  id, name, coordinates: { lat, lng }, category: 'historical', description: '', tags: [], dynasty: '', period: '',
  bestMonths: [10, 11, 12, 1, 2, 3], closedOn: [], ...extra,
});

const SITES = [
  site('red-fort', 'Red Fort', 28.6562, 77.241, { tags: ['UNESCO Heritage', 'Mughal', 'Fort'], dynasty: 'Mughal Empire', period: '1639 CE - 1857 CE', description: 'Mughal imperial fortress-palace' }),
  site('qutub-minar', 'Qutub Minar', 28.5245, 77.1855, { tags: ['UNESCO Heritage', 'Minaret'], dynasty: 'Delhi Sultanate (Mamluk Dynasty)', period: '1192 CE - 1220 CE' }),
  site('humayuns-tomb', "Humayun's Tomb", 28.5933, 77.2507, { tags: ['UNESCO Heritage', 'Mughal', 'Mausoleum'], dynasty: 'Mughal Empire', period: '1565 CE - 1572 CE' }),
  site('taj-mahal', 'Taj Mahal', 27.1751, 78.0421, { category: 'cultural', tags: ['UNESCO Heritage', 'Mughal', 'Mausoleum'], dynasty: 'Mughal Empire', period: '1632 CE - 1643 CE', closedOn: ['Friday'] }),
  site('fatehpur-sikri', 'Fatehpur Sikri', 27.0945, 77.6679, { tags: ['UNESCO Heritage', 'Mughal'], dynasty: 'Mughal Empire', period: '1571 CE - 1585 CE' }),
  site('jaipur', 'Jaipur', 26.9124, 75.7873, { tags: ['UNESCO Heritage', 'Pink City', 'Rajput', 'Royal Architecture'], dynasty: 'Kachwaha Rajputs', period: '1727 CE - Present', description: 'royal palaces and forts' }),
  site('chittorgarh', 'Chittorgarh Fort', 24.8887, 74.6269, { tags: ['UNESCO Heritage', 'Rajput', 'Hill Fort'], dynasty: 'Rajput (Guhila and Sisodia) of Mewar', period: '7th century CE - 1568 CE' }),
  site('golden-temple', 'Golden Temple (Harmandir Sahib)', 31.62, 74.8765, { category: 'religious', tags: ['Sikhism', 'Gurdwara', 'Pilgrimage'], dynasty: 'Sikh Gurus' }),
  site('amritsar', 'Amritsar', 31.6200, 74.8770, { category: 'religious', tags: ['Golden Temple', 'Sikhism'], dynasty: 'Sikh Gurus, Sikh Empire' }),
  site('thanjavur', 'Thanjavur', 10.7828, 79.1318, { tags: ['Chola Empire', 'Brihadeeswarar Temple'], dynasty: 'Chola Empire, Nayak Dynasty, Maratha Kingdom', period: '9th century CE - Present' }),
  site('madurai', 'Madurai', 9.9195, 78.1193, { category: 'religious', tags: ['Temple City', 'Meenakshi Temple'], dynasty: 'Pandya Kingdom, Nayak Dynasty', period: '3rd century BCE - Present' }),
  site('victoria-memorial', 'Victoria Memorial', 22.5448, 88.3426, { tags: ['Colonial Architecture', 'British Raj'], dynasty: 'British Colonial Rule', period: '1906 CE - 1921 CE' }),
  site('patna-golghar', 'Patna Golghar', 25.6197, 85.1399, { tags: ['British Architecture'], dynasty: 'British East India Company', period: '1786 CE' }),
];

const plan = (prefs) => new UltraAccurateRoutePlanner(SITES, []).createUltraAccurateRoute({
  start_date: '2027-01-11', transport_mode: 'car', ...prefs,
});

const panelDays = (route) => buildTripPlan(
  route.locations.map((l) => ({ ...SITES.find((s) => s.id === l.id), ...l })),
  { startDate: parseDateInput(route.startDate), mode: route.transportMode },
).totalDays;

test('every interest on the form matches some site', () => {
  ['historical', 'religious', 'architectural', 'royal_heritage', 'ancient_temples', 'forts_palaces', 'unesco_sites']
    .forEach((interest) => {
      const matches = SITES.filter((s) => scoreSite(s, { interests: [interest] }));
      expect(matches.length).toBeGreaterThan(0);
    });
});

test('the plan fits the days asked for, as the trip panel counts them', () => {
  [2, 3, 5, 8].forEach((days) => {
    const route = plan({ interests: ['unesco_sites'], max_travel_days: days });
    expect(panelDays(route)).toBeLessThanOrEqual(days);
    expect(route.locations.length).toBeGreaterThan(0);
  });
});

test('stops are matching sites only', () => {
  const route = plan({ interests: ['forts_palaces'], max_travel_days: 6 });
  route.locations.forEach((l) => expect(['red-fort', 'jaipur', 'chittorgarh']).toContain(l.id));
});

test('the same place is never two stops', () => {
  const route = plan({ interests: ['religious'], max_travel_days: 5 });
  const ids = route.locations.map((l) => l.id);
  expect(ids.includes('golden-temple') && ids.includes('amritsar')).toBe(false);
});

test('a trip from a start point begins near it', () => {
  const route = plan({ interests: ['unesco_sites'], max_travel_days: 3, start_location: { lat: 28.61, lng: 77.21 } });
  expect(['red-fort', 'qutub-minar', 'humayuns-tomb']).toContain(route.locations[0].id);
});

test('a distance limit with nothing inside it explains itself', () => {
  expect(() => plan({ interests: ['forts_palaces'], max_travel_days: 3, start_location: { lat: 9.9, lng: 78.1 }, max_distance_km: 100 }))
    .toThrow(/No matching sites within 100 km/);
});

test('preferred dynasty and era pull matching sites in', () => {
  const route = plan({ interests: ['historical'], max_travel_days: 3, preferred_dynasties: ['Mughal'], preferred_periods: ['mughal'] });
  route.locations.forEach((l) => expect(['red-fort', 'humayuns-tomb', 'taj-mahal', 'fatehpur-sikri']).toContain(l.id));
});

test('a plan that cannot use all the days says why', () => {
  const route = plan({ interests: ['forts_palaces'], max_travel_days: 9, start_location: { lat: 28.61, lng: 77.21 }, max_distance_km: 50 });
  expect(route.locations.map((l) => l.id)).toEqual(['red-fort']);
  expect(route.notice).toMatch(/within 50 km/);
});

test('periods are read into eras', () => {
  expect(startYear('1632 CE - 1643 CE')).toBe(1632);
  expect(startYear('3rd century BCE - 12th century CE')).toBe(-300);
  expect(startYear('5th - 6th century CE')).toBe(400);
  expect(eraOf({ period: '1632 CE - 1643 CE' })).toBe('mughal');
  expect(eraOf({ period: '9th century CE - Present' })).toBe('early-medieval');
  expect(eraOf({ period: '1906 CE - 1921 CE' })).toBe('colonial');
});

test('dynasty choices merge spellings of the same rule', () => {
  const options = dynastyOptions(SITES);
  expect(options).toContain('Mughal');
  expect(options).toContain('British');
  expect(options).not.toContain('British Raj');
});
