// The knowledge graph as data: nodes, explained links, filters and layouts.
// Kept free of React and canvas so it can be tested and reused.

import { explainConnection, routeMembership, STRONG } from './siteConnections';
import { coordsOf } from './tripPlan';

/** Link types people can switch on and off. Each groups one or more reason kinds. */
export const LINK_GROUPS = [
  { id: 'dynasty', label: 'Same dynasty', kinds: ['dynasty'] },
  { id: 'style', label: 'Same architecture', kinds: ['style'] },
  { id: 'faith', label: 'Pilgrimage & faith', kinds: ['circuit', 'faith'] },
  { id: 'route', label: 'River or route', kinds: ['river', 'route'] },
  { id: 'nearby', label: 'Close together', kinds: ['nearby'] },
];

export const CATEGORIES = ['religious', 'historical', 'cultural', 'natural', 'educational'];

export const groupOfKind = (kind) => LINK_GROUPS.find((g) => g.kinds.includes(kind))?.id || null;

/** Build nodes and explained links from the site list. */
export const buildGraph = (locations = [], routes = []) => {
  const sites = locations.filter((l) => coordsOf(l));
  const routesBySite = routeMembership(routes, sites);
  const nodes = sites.map((site) => ({
    id: site.id, name: site.name, category: site.category || 'default', data: site, degree: 0,
  }));
  const edges = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const link = explainConnection(nodes[i].data, nodes[j].data, { routesBySite });
      if (!link.linked) continue;
      // The link types this edge counts as: every group with a strong reason, strongest first.
      const groups = [];
      link.reasons.forEach((r) => {
        const g = groupOfKind(r.kind);
        if (g && r.weight >= STRONG && !groups.includes(g)) groups.push(g);
      });
      if (!groups.length) continue;
      edges.push({
        id: `${nodes[i].id}|${nodes[j].id}`,
        a: nodes[i], b: nodes[j],
        strength: link.strength, reasons: link.reasons, groups,
      });
      nodes[i].degree += 1;
      nodes[j].degree += 1;
    }
  }
  return { nodes, edges };
};

/** Which nodes and edges show under the current filters. */
export const applyFilters = (graph, { groups, categories }) => {
  const nodeIds = new Set(graph.nodes.filter((n) => categories.has(n.category) || !CATEGORIES.includes(n.category)).map((n) => n.id));
  const edges = graph.edges
    .filter((e) => nodeIds.has(e.a.id) && nodeIds.has(e.b.id) && e.groups.some((g) => groups.has(g)))
    .map((e) => ({ edge: e, group: e.groups.find((g) => groups.has(g)) }));
  const degree = new Map();
  edges.forEach(({ edge }) => {
    degree.set(edge.a.id, (degree.get(edge.a.id) || 0) + 1);
    degree.set(edge.b.id, (degree.get(edge.b.id) || 0) + 1);
  });
  return { nodeIds, edges, degree };
};

/** Neighbours of one site among the visible edges, strongest link first. */
export const neighboursOf = (visible, id) => visible.edges
  .filter(({ edge }) => edge.a.id === id || edge.b.id === id)
  .map(({ edge, group }) => ({ edge, group, other: edge.a.id === id ? edge.b : edge.a }))
  .sort((x, y) => y.edge.strength - x.edge.strength);

// ------------------------------------------------------------------ layouts

/**
 * Positions from latitude and longitude, scaled to fit a width x height box.
 * With stretch, each axis fills the box on its own (a seed for the network layout, not a map).
 */
export const geoPositions = (nodes, width, height, pad = 40, { stretch = false } = {}) => {
  const pts = nodes.map((n) => ({ id: n.id, ...coordsOf(n.data) }));
  if (!pts.length) return new Map();
  const meanLat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * k);
  const ys = pts.map((p) => -p.lat);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let sx = (width - 2 * pad) / (maxX - minX || 1);
  let sy = (height - 2 * pad) / (maxY - minY || 1);
  if (!stretch) { sx = Math.min(sx, sy); sy = sx; }
  const offX = (width - (maxX - minX) * sx) / 2;
  const offY = (height - (maxY - minY) * sy) / 2;
  return new Map(pts.map((p, i) => [p.id, { x: offX + (xs[i] - minX) * sx, y: offY + (ys[i] - minY) * sy }]));
};

export const nodeRadius = (degree) => Math.min(14, 4.5 + Math.sqrt(degree || 0) * 1.7);

/**
 * Settle a layout without animating it frame by frame.
 * mode 'network': force-directed over the visible links, seeded from geography so it is stable.
 * mode 'map': geographic, nudged apart just enough that nearby sites do not overlap.
 */
export const computeLayout = (graph, visible, { mode, width, height }) => {
  const nodes = graph.nodes.filter((n) => visible.nodeIds.has(n.id));
  const geo = geoPositions(nodes, width, height, 48, { stretch: mode !== 'map' });
  const pos = new Map(nodes.map((n) => [n.id, { ...geo.get(n.id), vx: 0, vy: 0 }]));
  const radius = (n) => nodeRadius(visible.degree.get(n.id));
  const cx = width / 2;
  const cy = height / 2;

  const collide = (strength) => {
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const p = pos.get(nodes[i].id);
        const q = pos.get(nodes[j].id);
        const dx = q.x - p.x || 0.01;
        const dy = q.y - p.y || 0.01;
        const d = Math.hypot(dx, dy);
        const min = radius(nodes[i]) + radius(nodes[j]) + 6;
        if (d < min) {
          const push = ((min - d) / d) * 0.5 * strength;
          p.x -= dx * push; p.y -= dy * push;
          q.x += dx * push; q.y += dy * push;
        }
      }
    }
  };

  if (mode === 'map') {
    for (let t = 0; t < 120; t += 1) {
      nodes.forEach((n) => {
        const p = pos.get(n.id);
        const g = geo.get(n.id);
        p.x += (g.x - p.x) * 0.1;
        p.y += (g.y - p.y) * 0.1;
      });
      collide(0.9);
    }
    return pos;
  }

  const springs = visible.edges.map(({ edge }) => ({
    p: pos.get(edge.a.id), q: pos.get(edge.b.id), len: 60 + (1 - edge.strength) * 70, k: 0.02 + 0.04 * edge.strength,
  }));
  const area = Math.max(width * height, 1);
  const repulse = area / Math.max(nodes.length, 1) * 0.9;
  let alpha = 1;
  for (let t = 0; t < 320; t += 1) {
    const heat = alpha;
    for (let i = 0; i < nodes.length; i += 1) {
      const p = pos.get(nodes[i].id);
      for (let j = i + 1; j < nodes.length; j += 1) {
        const q = pos.get(nodes[j].id);
        const dx = q.x - p.x || 0.01;
        const dy = q.y - p.y || 0.01;
        const d2 = Math.max(dx * dx + dy * dy, 25);
        const f = (repulse / d2) * heat;
        const d = Math.sqrt(d2);
        p.vx -= (dx / d) * f; p.vy -= (dy / d) * f;
        q.vx += (dx / d) * f; q.vy += (dy / d) * f;
      }
    }
    springs.forEach(({ p, q, len, k }) => {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const f = (d - len) * k * heat;
      p.vx += (dx / d) * f; p.vy += (dy / d) * f;
      q.vx -= (dx / d) * f; q.vy -= (dy / d) * f;
    });
    nodes.forEach((n) => {
      const p = pos.get(n.id);
      p.vx += ((cx - p.x) * 0.004 * heat * height) / width;
      p.vy += (cy - p.y) * 0.004 * heat;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 20) { p.vx *= 20 / speed; p.vy *= 20 / speed; }
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.55; p.vy *= 0.55;
    });
    alpha *= 0.988;
  }
  // Forces keep the seed's tall, India-like shape; stretch it to use the box's width.
  const pts = [...pos.values()];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs) || 1;
  const spanY = Math.max(...ys) - Math.min(...ys) || 1;
  const stretchX = Math.min(1.8, Math.max(1, (spanY * width) / height / spanX));
  pts.forEach((p) => { p.x = cx + (p.x - cx) * stretchX; });
  for (let t = 0; t < 20; t += 1) collide(1);
  return pos;
};

/** View transform that fits the given positions into the box. */
export const fitTransform = (positions, width, height, pad = 56) => {
  const pts = [...positions.values()];
  if (!pts.length) return { x: 0, y: 0, scale: 1 };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.max(0.3, Math.min(1.8, (width - 2 * pad) / (maxX - minX || 1), (height - 2 * pad) / (maxY - minY || 1)));
  return {
    scale,
    x: width / 2 - ((minX + maxX) / 2) * scale,
    y: height / 2 - ((minY + maxY) / 2) * scale,
  };
};

/** Most connected sites and strongest links, for the overview panel. */
export const highlights = (visible, nodes, n = 6) => ({
  hubs: nodes
    .filter((node) => visible.degree.get(node.id))
    .sort((a, b) => (visible.degree.get(b.id) || 0) - (visible.degree.get(a.id) || 0))
    .slice(0, n),
  strongest: [...visible.edges].sort((x, y) => y.edge.strength - x.edge.strength).slice(0, 5),
});
