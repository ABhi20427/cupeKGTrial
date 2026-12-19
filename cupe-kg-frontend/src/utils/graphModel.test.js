import {
  LINK_GROUPS, CATEGORIES, buildGraph, applyFilters, neighboursOf, computeLayout, fitTransform, geoPositions, highlights,
} from './graphModel';

const site = (id, name, lat, lng, extra = {}) => ({
  id, name, coordinates: { lat, lng }, category: 'historical', description: '', tags: [], dynasty: '', period: '', ...extra,
});

const SITES = [
  site('red-fort', 'Red Fort', 28.6562, 77.241, { dynasty: 'Mughal Empire', period: '1639 CE - 1857 CE' }),
  site('humayuns-tomb', "Humayun's Tomb", 28.5933, 77.2507, { dynasty: 'Mughal Empire', period: '1565 CE - 1572 CE' }),
  site('taj-mahal', 'Taj Mahal', 27.1751, 78.0421, { category: 'cultural', dynasty: 'Mughal Empire', period: '1632 CE - 1643 CE' }),
  site('thanjavur', 'Thanjavur', 10.7828, 79.1318, { category: 'religious', dynasty: 'Chola Empire', description: 'Shiva temple' }),
  site('madurai', 'Madurai', 9.9195, 78.1193, { category: 'religious', dynasty: 'Pandya Kingdom', description: 'Meenakshi temple' }),
  site('kaziranga', 'Kaziranga', 26.5775, 93.1711, { category: 'natural' }),
  site('nowhere', 'No coordinates', 0, 0, { coordinates: null }),
];

const ALL = { groups: new Set(LINK_GROUPS.map((g) => g.id)), categories: new Set(CATEGORIES) };

describe('buildGraph', () => {
  const graph = buildGraph(SITES, []);

  it('makes a node for every site with coordinates', () => {
    expect(graph.nodes.map((n) => n.id)).not.toContain('nowhere');
    expect(graph.nodes).toHaveLength(6);
  });

  it('links sites only for strong, explained reasons', () => {
    const ids = graph.edges.map((e) => e.id);
    expect(ids).toContain('red-fort|humayuns-tomb');
    expect(ids).toContain('red-fort|taj-mahal');
    // Kaziranga shares nothing strong with anyone here.
    expect(graph.edges.some((e) => e.a.id === 'kaziranga' || e.b.id === 'kaziranga')).toBe(false);
    graph.edges.forEach((e) => {
      expect(e.groups.length).toBeGreaterThan(0);
      expect(e.reasons.length).toBeGreaterThan(0);
    });
  });

  it('files a link under every link type it qualifies for, dynasty first', () => {
    const delhi = graph.edges.find((e) => e.id === 'red-fort|humayuns-tomb');
    expect(delhi.groups).toEqual(expect.arrayContaining(['dynasty', 'nearby']));
    expect(delhi.groups[0]).toBe('dynasty');
  });
});

describe('applyFilters', () => {
  const graph = buildGraph(SITES, []);

  it('keeps everything with all filters on', () => {
    const vis = applyFilters(graph, ALL);
    expect(vis.edges).toHaveLength(graph.edges.length);
    expect(vis.nodeIds.size).toBe(graph.nodes.length);
  });

  it('drops links whose only types are switched off, and recolours the rest', () => {
    const vis = applyFilters(graph, { ...ALL, groups: new Set(['nearby']) });
    const delhi = vis.edges.find(({ edge }) => edge.id === 'red-fort|humayuns-tomb');
    expect(delhi.group).toBe('nearby');
    expect(vis.edges.some(({ edge }) => edge.id === 'red-fort|taj-mahal')).toBe(false);
  });

  it('hides sites of a switched-off category with their links', () => {
    const vis = applyFilters(graph, { ...ALL, categories: new Set(['historical', 'religious', 'natural']) });
    expect(vis.nodeIds.has('taj-mahal')).toBe(false);
    expect(vis.edges.some(({ edge }) => edge.a.id === 'taj-mahal' || edge.b.id === 'taj-mahal')).toBe(false);
  });

  it('lists a site\'s neighbours strongest first', () => {
    const vis = applyFilters(graph, ALL);
    const near = neighboursOf(vis, 'red-fort');
    expect(near.map((n) => n.other.id)).toEqual(expect.arrayContaining(['humayuns-tomb', 'taj-mahal']));
    for (let i = 1; i < near.length; i += 1) expect(near[i - 1].edge.strength).toBeGreaterThanOrEqual(near[i].edge.strength);
    expect(highlights(vis, graph.nodes).hubs[0].id).toBe('red-fort');
  });
});

describe('layouts', () => {
  const graph = buildGraph(SITES, []);
  const vis = applyFilters(graph, ALL);

  it('places the map layout by geography: north is up, east is right', () => {
    const pos = geoPositions(graph.nodes, 900, 1000);
    expect(pos.get('red-fort').y).toBeLessThan(pos.get('madurai').y);
    expect(pos.get('kaziranga').x).toBeGreaterThan(pos.get('red-fort').x);
  });

  it.each(['network', 'map'])('%s layout keeps sites apart and on finite positions', (mode) => {
    const pos = computeLayout(graph, vis, { mode, width: 1000, height: 720 });
    expect(pos.size).toBe(graph.nodes.length);
    const pts = [...pos.values()];
    pts.forEach((p) => { expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true); });
    for (let i = 0; i < pts.length; i += 1) {
      for (let j = i + 1; j < pts.length; j += 1) {
        expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(8);
      }
    }
  });

  it('is deterministic, so reopening the graph shows the same picture', () => {
    const a = computeLayout(graph, vis, { mode: 'network', width: 1000, height: 720 });
    const b = computeLayout(graph, vis, { mode: 'network', width: 1000, height: 720 });
    expect([...a.values()]).toEqual([...b.values()]);
  });

  it('fits positions inside the screen', () => {
    const pos = computeLayout(graph, vis, { mode: 'network', width: 1000, height: 720 });
    const v = fitTransform(pos, 600, 400);
    [...pos.values()].forEach((p) => {
      const x = p.x * v.scale + v.x;
      const y = p.y * v.scale + v.y;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(600);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(400);
    });
  });
});
