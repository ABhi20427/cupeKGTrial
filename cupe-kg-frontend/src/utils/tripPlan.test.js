import {
  buildTripPlan, estimateLeg, formatHours, describeMonths, parseDateInput, resolveSite, suggestStartShift,
} from './tripPlan';

const delhi = { id: 'delhi', name: 'Delhi', coordinates: { lat: 28.6139, lng: 77.209 }, days: 1 };
const taj = {
  id: 'taj-mahal', name: 'Taj Mahal', coordinates: { lat: 27.1751, lng: 78.0421 },
  days: 1, closedOn: ['Friday'], bestMonths: [10, 11, 12, 1, 2, 3],
};
const varanasi = { id: 'varanasi', name: 'Varanasi', coordinates: [25.3176, 82.9739], days: 2, bestMonths: [10, 11, 12, 1, 2, 3] };

// 1 January 2027 is a Friday.
const FRIDAY = parseDateInput('2027-01-01');

test('short legs happen on the morning of arrival, long legs get their own day', () => {
  const plan = buildTripPlan([delhi, taj, varanasi], { startDate: parseDateInput('2027-01-04'), mode: 'car' });
  // Delhi (1) + Taj (1, morning drive) + travel day + Varanasi (2)
  expect(plan.totalDays).toBe(5);
  expect(plan.days.map((d) => d.kind)).toEqual(['explore', 'explore', 'travel', 'explore', 'explore']);
  expect(plan.days[1].leg.to).toBe('Taj Mahal');
  expect(plan.days[2].leg.to).toBe('Varanasi');
});

test('road estimate is longer than the straight line', () => {
  const leg = estimateLeg(delhi, taj, 'car');
  expect(leg.distanceKm).toBeGreaterThan(200);
  expect(leg.hours).toBeGreaterThan(3.5);
  expect(leg.mode).toBe('car');
});

test('flights are not used for short hops, and mixed picks by distance', () => {
  expect(estimateLeg(delhi, taj, 'flight').mode).toBe('car');
  expect(estimateLeg(delhi, varanasi, 'mixed').mode).toBe('train');
});

test('warns when the only day at a site is its closing day, and suggests a new start', () => {
  const plan = buildTripPlan([taj], { startDate: FRIDAY });
  expect(plan.conflicts).toBe(1);
  expect(plan.days[0].isClosed).toBe(true);
  expect(plan.days[0].warnings[0].kind).toBe('closed');
  expect(suggestStartShift([taj], { startDate: FRIDAY })).toBe(1);
});

test('a closed day is not a conflict when another day at the stop is open', () => {
  const plan = buildTripPlan([{ ...taj, days: 2 }], { startDate: FRIDAY });
  expect(plan.conflicts).toBe(0);
  expect(plan.days[0].warnings[0].text).toMatch(/day 2 instead/);
});

test('warns about visiting outside the best season', () => {
  const plan = buildTripPlan([taj], { startDate: parseDateInput('2027-06-07') });
  expect(plan.days[0].warnings.some((w) => w.kind === 'season')).toBe(true);
  const winter = buildTripPlan([taj], { startDate: parseDateInput('2027-01-04') });
  expect(winter.days[0].warnings).toHaveLength(0);
});

test('resolves route stops to full site records by id, name or nearby coordinates', () => {
  const sites = [taj, varanasi];
  expect(resolveSite({ id: 'taj-mahal', name: 'Taj' }, sites).closedOn).toEqual(['Friday']);
  expect(resolveSite({ name: 'varanasi' }, sites).id).toBe('varanasi');
  expect(resolveSite({ name: 'Agra', coordinates: [27.17, 78.04] }, sites).id).toBe('taj-mahal');
});

test('formatting helpers', () => {
  expect(formatHours(4.75)).toBe('4 h 45 min');
  expect(formatHours(0.5)).toBe('30 min');
  expect(describeMonths([10, 11, 12, 1, 2, 3])).toBe('Oct to Mar');
});
