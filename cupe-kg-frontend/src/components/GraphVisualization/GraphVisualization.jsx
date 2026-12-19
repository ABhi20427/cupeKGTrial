import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapContext } from '../../context/MapContext';
import { STRONG } from '../../utils/siteConnections';
import {
  LINK_GROUPS, CATEGORIES, buildGraph, applyFilters, neighboursOf, computeLayout,
  fitTransform, highlights, nodeRadius, groupOfKind,
} from '../../utils/graphModel';
import './GraphVisualization.css';

const EMPTY_GRAPH = { nodes: [], edges: [] };
// Layouts are computed in a virtual box and then fitted to the screen. The map box follows India's
// shape; the network box follows the stage's shape (in coarse steps, so resizing rarely re-lays out).
const MAP_BOX = [900, 1000];
const networkBox = (w, h) => {
  const aspect = w && h ? Math.round(clamp(w / h, 0.6, 2.4) * 5) / 5 : 1.4;
  return [Math.round(1000 * Math.sqrt(aspect)), Math.round(1000 / Math.sqrt(aspect))];
};
const CURVE = { network: 0.06, map: 0.14 };
const TWEEN_MS = 650;
const MIN_SCALE = 0.25;
const MAX_SCALE = 6;

const easeOut = (t) => 1 - (1 - t) ** 3;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Colours come from the design tokens so the graph follows the rest of the app.
const readPalette = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    cat: Object.fromEntries([...CATEGORIES, 'default'].map((c) => [c, v(`--graph-cat-${c}`)])),
    link: Object.fromEntries(LINK_GROUPS.map((g) => [g.id, v(`--graph-link-${g.id}`)])),
    bg: v('--gallery-bg'),
    ink: v('--gallery-ink'),
    muted: v('--gallery-muted'),
    accent: v('--gallery-accent'),
    font: v('--font-body') || 'sans-serif',
  };
};

// Control point for a gently curved link, so parallel links do not sit on top of each other.
const controlPoint = (a, b, curve) => ({
  x: (a.x + b.x) / 2 - (b.y - a.y) * curve,
  y: (a.y + b.y) / 2 + (b.x - a.x) * curve,
});

const distanceToCurve = (pt, a, c, b) => {
  let best = Infinity;
  let prev = a;
  for (let i = 1; i <= 16; i += 1) {
    const t = i / 16;
    const u = 1 - t;
    const cur = { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const len2 = dx * dx + dy * dy || 1;
    const k = clamp(((pt.x - prev.x) * dx + (pt.y - prev.y) * dy) / len2, 0, 1);
    best = Math.min(best, Math.hypot(pt.x - (prev.x + k * dx), pt.y - (prev.y + k * dy)));
    prev = cur;
  }
  return best;
};

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path d={d} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

const GraphVisualization = ({ isVisible, onClose }) => {
  const { locations, routes, selectedLocation, selectLocation } = useMapContext();
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const searchRef = useRef(null);

  const [palette, setPalette] = useState(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [mode, setMode] = useState('network');
  const [groups, setGroups] = useState(() => new Set(LINK_GROUPS.map((g) => g.id)));
  const [categories, setCategories] = useState(() => new Set(CATEGORIES));
  const [focus, setFocus] = useState(null); // { type: 'site', id } | { type: 'link', id, from }
  const [hover, setHover] = useState(null); // { type: 'node' | 'edge', id }
  const [query, setQuery] = useState('');

  // Drawing state lives in refs: the canvas is redrawn on demand, never in a constant loop.
  const posRef = useRef(new Map());
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const screenRef = useRef([]);
  const dragRef = useRef(null);
  const frameRef = useRef(0);
  const tweenRef = useRef(0);
  const userMovedRef = useRef(false);
  const lastLayoutRef = useRef(null);
  const drawRef = useRef(() => {});
  const stateRef = useRef({});

  // ---------------------------------------------------------------- data

  const graph = useMemo(
    () => (isVisible ? buildGraph(locations, routes) : EMPTY_GRAPH),
    [isVisible, locations, routes],
  );
  const visible = useMemo(() => applyFilters(graph, { groups, categories }), [graph, groups, categories]);
  const [boxW, boxH] = mode === 'map' ? MAP_BOX : networkBox(size.w, size.h);
  const hasSize = size.w > 0 && size.h > 0;
  const layout = useMemo(() => {
    if (!isVisible || !graph.nodes.length || !hasSize) return null;
    return computeLayout(graph, visible, { mode, width: boxW, height: boxH });
  }, [isVisible, graph, visible, mode, boxW, boxH, hasSize]);

  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const edgeById = useMemo(() => new Map(graph.edges.map((e) => [e.id, e])), [graph]);
  const visibleEdgeIds = useMemo(() => new Set(visible.edges.map(({ edge }) => edge.id)), [visible]);

  const focusNode = focus?.type === 'site' && visible.nodeIds.has(focus.id) ? nodeById.get(focus.id) : null;
  const focusEdge = focus?.type === 'link' && visibleEdgeIds.has(focus.id) ? edgeById.get(focus.id) : null;
  const neighbours = useMemo(() => (focusNode ? neighboursOf(visible, focusNode.id) : []), [focusNode, visible]);

  // What to bring forward: the focused site and its neighbours, a focused link, or a hovered site.
  const emphasis = useMemo(() => {
    const around = (id) => {
      const nodes = new Set([id]);
      const edges = new Set();
      visible.edges.forEach(({ edge }) => {
        if (edge.a.id === id || edge.b.id === id) {
          nodes.add(edge.a.id); nodes.add(edge.b.id); edges.add(edge.id);
        }
      });
      return { nodes, edges };
    };
    if (focusNode) return around(focusNode.id);
    if (focusEdge) return { nodes: new Set([focusEdge.a.id, focusEdge.b.id]), edges: new Set([focusEdge.id]) };
    if (hover?.type === 'node' && visible.nodeIds.has(hover.id)) return around(hover.id);
    return null;
  }, [focusNode, focusEdge, hover, visible]);

  const groupCounts = useMemo(() => Object.fromEntries(LINK_GROUPS.map((g) => [
    g.id,
    graph.edges.filter((e) => e.groups.includes(g.id) && visible.nodeIds.has(e.a.id) && visible.nodeIds.has(e.b.id)).length,
  ])), [graph, visible]);
  const categoryCounts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [
    c, graph.nodes.filter((n) => n.category === c).length,
  ])), [graph]);
  const overview = useMemo(() => highlights(visible, graph.nodes), [visible, graph]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return graph.nodes
      .filter((n) => n.name.toLowerCase().includes(q))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name))
      .slice(0, 6);
  }, [graph, query]);

  stateRef.current = { palette, visible, emphasis, focus, hover, mode, size };

  // ---------------------------------------------------------------- drawing

  const requestDraw = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      drawRef.current();
    });
  }, []);

  drawRef.current = () => {
    const canvas = canvasRef.current;
    const { palette: P, visible: vis, emphasis: em, focus: f, hover: hv, mode: m, size: { w, h } } = stateRef.current;
    if (!canvas || !P || !w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const v = viewRef.current;
    const pos = posRef.current;
    const toScreen = (p) => ({ x: p.x * v.scale + v.x, y: p.y * v.scale + v.y });
    const sizeK = clamp(Math.sqrt(v.scale), 0.75, 1.6);

    // Links: quiet ones first, emphasised ones on top.
    const quiet = [];
    const loud = [];
    vis.edges.forEach((item) => {
      const selected = f?.type === 'link' && f.id === item.edge.id;
      const hovered = hv?.type === 'edge' && hv.id === item.edge.id;
      const hot = selected || hovered || (em ? em.edges.has(item.edge.id) : false);
      (hot ? loud : quiet).push({ ...item, selected, hovered, hot });
    });
    [...quiet, ...loud].forEach(({ edge, group, selected, hovered, hot }) => {
      const p = pos.get(edge.a.id);
      const q = pos.get(edge.b.id);
      if (!p || !q) return;
      const a = toScreen(p);
      const b = toScreen(q);
      const c = controlPoint(a, b, CURVE[m]);
      ctx.globalAlpha = selected || hovered ? 1 : hot ? 0.9 : em ? 0.05 : (0.14 + 0.36 * edge.strength) * (m === 'map' ? 0.7 : 1);
      ctx.strokeStyle = P.link[group];
      ctx.lineWidth = selected ? 3 : hovered || hot ? 1.8 : 0.6 + edge.strength;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
      ctx.stroke();
    });

    // Sites.
    const screen = [];
    vis.nodeIds.forEach((id) => {
      const p = pos.get(id);
      if (!p) return;
      const s = toScreen(p);
      const degree = vis.degree.get(id) || 0;
      screen.push({ id, x: s.x, y: s.y, r: nodeRadius(degree) * sizeK, degree });
    });
    const bright = (n) => !em || em.nodes.has(n.id);
    screen.sort((x, y) => Number(bright(x)) - Number(bright(y)) || x.degree - y.degree);
    const nodeOf = (id) => stateRef.current.nodeById.get(id);
    screen.forEach((n) => {
      const node = nodeOf(n.id);
      ctx.globalAlpha = bright(n) ? 1 : 0.18;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = P.cat[node?.category] || P.cat.default;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = P.bg;
      ctx.stroke();
      const isFocus = f?.type === 'site' && f.id === n.id;
      const isHover = hv?.type === 'node' && hv.id === n.id;
      if (isFocus || isHover) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + 4, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = isFocus ? P.accent : P.ink;
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
    screenRef.current = screen;

    // Labels by priority, skipped where they would collide.
    const linkEnds = f?.type === 'link' ? new Set(f.id.split('|')) : null;
    const priority = (n) => {
      if (f?.type === 'site' && f.id === n.id) return 1000;
      if (linkEnds?.has(n.id)) return 900;
      if (hv?.type === 'node' && hv.id === n.id) return 800;
      if (em) return em.nodes.has(n.id) ? 500 + n.degree : -1;
      return n.degree;
    };
    const boxes = [];
    // Every site's dot counts as taken space, so labels do not cover other sites.
    screen.forEach((n) => boxes.push({ x: n.x - n.r, y: n.y - n.r, w: n.r * 2, h: n.r * 2, id: n.id }));
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const topDegrees = screen.map((n) => n.degree).sort((a, b) => b - a);
    const hubCut = topDegrees[Math.min(9, topDegrees.length - 1)] || 0;
    [...screen]
      .map((n) => ({ ...n, pr: priority(n) }))
      .filter((n) => n.pr >= 0)
      .sort((a, b) => b.pr - a.pr)
      .forEach((n) => {
        const node = nodeOf(n.id);
        if (!node) return;
        const strong = n.pr >= 800;
        ctx.font = `${strong || n.degree >= hubCut ? 600 : 400} ${strong ? 14 : 12}px ${P.font}`;
        const tw = ctx.measureText(node.name).width;
        const th = strong ? 16 : 14;
        const gap = n.r + 5;
        const spots = [
          { x: n.x + gap, y: n.y - th / 2 },
          { x: n.x - gap - tw, y: n.y - th / 2 },
          { x: n.x - tw / 2, y: n.y - gap - th },
          { x: n.x - tw / 2, y: n.y + gap },
        ];
        const others = (b) => boxes.some((o) => o.id !== n.id && b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
        const spot = spots.map((s) => ({ ...s, w: tw, h: th })).find((b) => b.x > 2 && b.x + b.w < w - 2 && b.y > 2 && b.y + b.h < h - 2 && !others(b));
        if (!spot) return;
        boxes.push({ ...spot, id: n.id });
        ctx.lineWidth = 4;
        ctx.strokeStyle = P.bg;
        ctx.strokeText(node.name, spot.x, spot.y + th / 2);
        ctx.fillStyle = strong || n.pr >= 500 || n.degree >= hubCut ? P.ink : P.muted;
        ctx.fillText(node.name, spot.x, spot.y + th / 2);
      });
  };
  stateRef.current.nodeById = nodeById;

  useEffect(() => { requestDraw(); }, [palette, visible, emphasis, focus, hover, size, mode, requestDraw]);

  // A hover started on a panel row would otherwise outlive the row when the panel changes.
  useEffect(() => { setHover(null); }, [focus]);

  const animate = useCallback((step) => {
    cancelAnimationFrame(tweenRef.current);
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / TWEEN_MS);
      step(easeOut(t));
      drawRef.current();
      if (t < 1) tweenRef.current = requestAnimationFrame(tick);
    };
    tweenRef.current = requestAnimationFrame(tick);
  }, []);

  const moveViewTo = useCallback((target) => {
    if (prefersReducedMotion()) {
      viewRef.current = target;
      requestDraw();
      return;
    }
    const from = { ...viewRef.current };
    animate((t) => {
      viewRef.current = {
        x: from.x + (target.x - from.x) * t,
        y: from.y + (target.y - from.y) * t,
        scale: from.scale + (target.scale - from.scale) * t,
      };
    });
  }, [animate, requestDraw]);

  // ---------------------------------------------------------------- lifecycle

  // On opening: fresh colours, and start on the site the visitor was looking at.
  useEffect(() => {
    if (!isVisible) return undefined;
    setPalette(readPalette());
    setFocus(selectedLocation ? { type: 'site', id: selectedLocation.id } : null);
    setHover(null);
    setQuery('');
    posRef.current = new Map();
    lastLayoutRef.current = null;
    return () => {
      cancelAnimationFrame(frameRef.current);
      cancelAnimationFrame(tweenRef.current);
      frameRef.current = 0;
    };
    // Only on open: later changes to the map selection should not move the graph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible]);

  useEffect(() => {
    const el = stageRef.current;
    if (!isVisible || !el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isVisible]);

  // New layout (filters or layout mode changed): glide sites to their new places and refit.
  useEffect(() => {
    if (!layout || !size.w || !size.h) return;
    const target = fitTransform(layout, size.w, size.h);
    if (lastLayoutRef.current === layout) {
      if (!userMovedRef.current) { viewRef.current = target; requestDraw(); }
      return;
    }
    const first = posRef.current.size === 0;
    lastLayoutRef.current = layout;
    userMovedRef.current = false;
    if (first || prefersReducedMotion()) {
      posRef.current = new Map([...layout].map(([id, p]) => [id, { x: p.x, y: p.y }]));
      viewRef.current = target;
      requestDraw();
      return;
    }
    const from = new Map(posRef.current);
    const fromView = { ...viewRef.current };
    animate((t) => {
      const next = new Map();
      layout.forEach((p, id) => {
        const a = from.get(id) || p;
        next.set(id, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t });
      });
      posRef.current = next;
      viewRef.current = {
        x: fromView.x + (target.x - fromView.x) * t,
        y: fromView.y + (target.y - fromView.y) * t,
        scale: fromView.scale + (target.scale - fromView.scale) * t,
      };
    });
  }, [layout, size.w, size.h, animate, requestDraw]);

  // Esc steps back: clear the search, then the selection, then close.
  const escapeRef = useRef(() => {});
  escapeRef.current = () => {
    if (focus?.type === 'link' && focus.from) setFocus({ type: 'site', id: focus.from });
    else if (focus) setFocus(null);
    else onClose();
  };
  useEffect(() => {
    if (!isVisible) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') escapeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isVisible]);

  // ---------------------------------------------------------------- interaction

  const localPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const nodeAt = (pt) => {
    let best = null;
    let bestD = Infinity;
    screenRef.current.forEach((n) => {
      const d = Math.hypot(n.x - pt.x, n.y - pt.y);
      if (d <= n.r + 4 && d < bestD) { best = n.id; bestD = d; }
    });
    return best;
  };

  const edgeAt = (pt) => {
    const v = viewRef.current;
    const toScreen = (p) => ({ x: p.x * v.scale + v.x, y: p.y * v.scale + v.y });
    let best = null;
    let bestD = 6;
    visible.edges.forEach(({ edge }) => {
      if (emphasis && !emphasis.edges.has(edge.id)) return;
      const p = posRef.current.get(edge.a.id);
      const q = posRef.current.get(edge.b.id);
      if (!p || !q) return;
      const a = toScreen(p);
      const b = toScreen(q);
      const d = distanceToCurve(pt, a, controlPoint(a, b, CURVE[mode]), b);
      if (d < bestD) { best = edge.id; bestD = d; }
    });
    return best;
  };

  const zoomAt = useCallback((pt, factor) => {
    const v = viewRef.current;
    const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
    const k = scale / v.scale;
    viewRef.current = { scale, x: pt.x - (pt.x - v.x) * k, y: pt.y - (pt.y - v.y) * k };
    userMovedRef.current = true;
    requestDraw();
  }, [requestDraw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!isVisible || !canvas) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      zoomAt({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-e.deltaY * 0.0015));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [isVisible, zoomAt]);

  const handlePointerDown = (e) => {
    const pt = localPoint(e);
    dragRef.current = { start: pt, last: pt, node: nodeAt(pt), moved: false };
    canvasRef.current.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const pt = localPoint(e);
    const drag = dragRef.current;
    if (drag) {
      if (!drag.moved && Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) > 3) {
        drag.moved = true;
        cancelAnimationFrame(tweenRef.current);
      }
      if (drag.moved) {
        const v = viewRef.current;
        if (drag.node) {
          posRef.current.set(drag.node, { x: (pt.x - v.x) / v.scale, y: (pt.y - v.y) / v.scale });
        } else {
          viewRef.current = { ...v, x: v.x + pt.x - drag.last.x, y: v.y + pt.y - drag.last.y };
          userMovedRef.current = true;
        }
        drag.last = pt;
        requestDraw();
      }
      return;
    }
    const node = nodeAt(pt);
    const edge = node ? null : edgeAt(pt);
    const next = node ? { type: 'node', id: node } : edge ? { type: 'edge', id: edge } : null;
    if (next?.type !== hover?.type || next?.id !== hover?.id) setHover(next);
    canvasRef.current.style.cursor = next ? 'pointer' : 'grab';
  };

  const handlePointerUp = (e) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved) return;
    const pt = localPoint(e);
    const node = nodeAt(pt);
    if (node) {
      setFocus((f) => (f?.type === 'site' && f.id === node ? null : { type: 'site', id: node }));
      return;
    }
    const edge = edgeAt(pt);
    if (edge) {
      setFocus((f) => ({ type: 'link', id: edge, from: f?.type === 'site' ? f.id : f?.from || null }));
      return;
    }
    setFocus(null);
  };

  const fitView = () => {
    if (!layout || !size.w) return;
    userMovedRef.current = false;
    moveViewTo(fitTransform(layout, size.w, size.h));
  };

  const zoomBy = (factor) => zoomAt({ x: size.w / 2, y: size.h / 2 }, factor);

  // Bring a site into view if it is near the edge or off screen.
  const revealSite = (id) => {
    const p = (layout && layout.get(id)) || posRef.current.get(id);
    if (!p || !size.w) return;
    const v = viewRef.current;
    const sx = p.x * v.scale + v.x;
    const sy = p.y * v.scale + v.y;
    if (sx > size.w * 0.15 && sx < size.w * 0.85 && sy > size.h * 0.15 && sy < size.h * 0.85) return;
    userMovedRef.current = true;
    moveViewTo({ scale: v.scale, x: size.w / 2 - p.x * v.scale, y: size.h / 2 - p.y * v.scale });
  };

  const focusSite = (id, { reveal = false } = {}) => {
    const node = nodeById.get(id);
    if (node && !categories.has(node.category) && CATEGORIES.includes(node.category)) {
      setCategories((prev) => new Set([...prev, node.category]));
    }
    setFocus({ type: 'site', id });
    if (reveal) revealSite(id);
  };

  const toggleIn = (setter, id) => setter((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const showOnMap = (node) => {
    selectLocation(node.data);
    onClose();
  };

  const resetFilters = () => {
    setGroups(new Set(LINK_GROUPS.map((g) => g.id)));
    setCategories(new Set(CATEGORIES));
  };

  if (!isVisible) return null;

  // ---------------------------------------------------------------- panel content

  const reasonColour = (kind) => {
    const g = groupOfKind(kind);
    return g ? `var(--graph-link-${g})` : 'var(--gallery-rule)';
  };

  const groupedNeighbours = LINK_GROUPS
    .map((g) => ({ group: g, items: neighbours.filter((n) => n.group === g.id) }))
    .filter((g) => g.items.length);

  const reasonFor = (edge, group) => (
    edge.reasons.find((r) => r.weight >= STRONG && groupOfKind(r.kind) === group) || edge.reasons[0]
  ).text;

  const renderSitePanel = (node) => (
    <>
      <div className="graph-panel-head">
        <span className="graph-panel-kicker">
          <span className="graph-dot" style={{ backgroundColor: `var(--graph-cat-${CATEGORIES.includes(node.category) ? node.category : 'default'})` }} />
          {capitalise(node.category)} site
        </span>
        <h3 className="graph-panel-title">{node.name}</h3>
        {(node.data.dynasty || node.data.period) && (
          <p className="graph-panel-meta">{[node.data.dynasty, node.data.period].filter(Boolean).join(' · ')}</p>
        )}
        <div className="graph-panel-actions">
          <button type="button" className="graph-btn graph-btn--primary" onClick={() => showOnMap(node)}>Show on map</button>
          <button type="button" className="graph-btn" onClick={() => setFocus(null)}>Back to overview</button>
        </div>
      </div>
      <p className="graph-panel-count">
        {neighbours.length
          ? `Linked to ${neighbours.length} ${neighbours.length === 1 ? 'site' : 'sites'}`
          : 'No links with the current filters.'}
      </p>
      {groupedNeighbours.map(({ group, items }) => (
        <section key={group.id} className="graph-panel-section">
          <h4 className="graph-section-title">
            <span className="graph-line" style={{ backgroundColor: `var(--graph-link-${group.id})` }} />
            {group.label}
            <span className="graph-section-count">{items.length}</span>
          </h4>
          <ul className="connection-list">
            {items.map(({ edge, other }) => (
              <li key={edge.id}>
                <button
                  type="button"
                  onClick={() => setFocus({ type: 'link', id: edge.id, from: node.id })}
                  onMouseEnter={() => setHover({ type: 'edge', id: edge.id })}
                  onMouseLeave={() => setHover(null)}
                >
                  <strong>{other.name}</strong>
                  <span>{reasonFor(edge, group.id)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );

  const renderLinkPanel = (edge) => {
    const from = focus.from && nodeById.get(focus.from);
    return (
      <div className="connection-card">
        {from && (
          <button type="button" className="graph-back" onClick={() => setFocus({ type: 'site', id: from.id })}>
            <Icon d="M15 6l-6 6 6 6" /> {from.name}
          </button>
        )}
        <span className="graph-panel-kicker">Why they&rsquo;re linked</span>
        <h3 className="connection-title graph-panel-title">
          {edge.a.name} <span className="connection-amp" aria-label="and">&amp;</span> {edge.b.name}
        </h3>
        <div className="graph-strength" aria-label={`Link strength ${Math.round(edge.strength * 100)} percent`}>
          <span style={{ width: `${Math.round(edge.strength * 100)}%` }} />
        </div>
        <ul className="connection-reasons">
          {edge.reasons.map((reason) => (
            <li key={reason.text} className={reason.weight >= STRONG ? 'is-strong' : ''}>
              <span className="graph-line" style={{ backgroundColor: reasonColour(reason.kind) }} />
              {reason.text}
            </li>
          ))}
        </ul>
        <div className="graph-panel-actions">
          {[edge.a, edge.b].map((node) => (
            <button key={node.id} type="button" className="graph-btn" onClick={() => focusSite(node.id, { reveal: true })}>
              Explore {node.name}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderOverview = () => (
    <>
      <div className="graph-panel-head">
        <span className="graph-panel-kicker">Overview</span>
        <h3 className="graph-panel-title">A web of shared stories</h3>
        <p className="graph-panel-meta">
          Each line is a reason two sites belong together: a shared dynasty, building style, pilgrimage,
          river or simply being close. Select a site or a line to see why.
        </p>
      </div>
      {overview.hubs.length > 0 && (
        <section className="graph-panel-section">
          <h4 className="graph-section-title">Most connected</h4>
          <ol className="graph-rank">
            {overview.hubs.map((node) => (
              <li key={node.id}>
                <button type="button" onClick={() => focusSite(node.id, { reveal: true })}>
                  <span className="graph-dot" style={{ backgroundColor: `var(--graph-cat-${CATEGORIES.includes(node.category) ? node.category : 'default'})` }} />
                  <span className="graph-rank-name">{node.name}</span>
                  <span className="graph-rank-count">{visible.degree.get(node.id)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {overview.strongest.length > 0 && (
        <section className="graph-panel-section">
          <h4 className="graph-section-title">Strongest links</h4>
          <ul className="connection-list">
            {overview.strongest.map(({ edge, group }) => (
              <li key={edge.id}>
                <button type="button" onClick={() => setFocus({ type: 'link', id: edge.id, from: null })}>
                  <strong>{edge.a.name} &amp; {edge.b.name}</strong>
                  <span>
                    <span className="graph-line graph-line--inline" style={{ backgroundColor: `var(--graph-link-${group})` }} />
                    {edge.reasons.filter((r) => r.weight >= STRONG).length} shared threads
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );

  const hoveredEdge = hover?.type === 'edge' && !focusEdge ? edgeById.get(hover.id) : null;

  return (
    <div className="graph-visualization" role="dialog" aria-modal="true" aria-labelledby="graph-title">
      <header className="graph-header">
        <div className="graph-heading">
          <span className="ui-kicker graph-kicker">Knowledge graph</span>
          <h2 id="graph-title">How the sites connect</h2>
          <p className="graph-summary">
            <strong>{visible.nodeIds.size}</strong> sites <span aria-hidden="true">·</span> <strong>{visible.edges.length}</strong> links
          </p>
        </div>
        <div className="graph-controls">
          <div className="graph-segmented" role="group" aria-label="Arrange sites">
            {[['network', 'By connection'], ['map', 'By geography']].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
          <button onClick={onClose} className="close-graph ui-icon-btn" aria-label="Close knowledge graph">
            <Icon d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
      </header>

      <div className="graph-body">
        <aside className="graph-rail" aria-label="Find and filter">
          <div className="graph-search">
            <svg className="graph-search-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" fill="none" />
              <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Find a site"
              aria-label="Find a site in the graph"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchResults[0]) {
                  focusSite(searchResults[0].id, { reveal: true });
                  setQuery('');
                }
                if (e.key === 'Escape' && query) {
                  e.stopPropagation();
                  e.nativeEvent.stopImmediatePropagation();
                  setQuery('');
                }
              }}
            />
            {query.trim() && (
              <ul className="graph-search-results">
                {searchResults.length ? searchResults.map((node) => (
                  <li key={node.id}>
                    <button type="button" onClick={() => { focusSite(node.id, { reveal: true }); setQuery(''); }}>
                      <span className="graph-dot" style={{ backgroundColor: `var(--graph-cat-${CATEGORIES.includes(node.category) ? node.category : 'default'})` }} />
                      {node.name}
                    </button>
                  </li>
                )) : <li className="graph-search-empty">No site called &ldquo;{query.trim()}&rdquo;</li>}
              </ul>
            )}
          </div>

          <section className="graph-filter">
            <h3 className="graph-filter-title">Show links by</h3>
            <div className="graph-chips">
              {LINK_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="graph-chip"
                  aria-pressed={groups.has(g.id)}
                  onClick={() => toggleIn(setGroups, g.id)}
                >
                  <span className="graph-line" style={{ backgroundColor: `var(--graph-link-${g.id})` }} />
                  <span className="graph-chip-label">{g.label}</span>
                  <span className="graph-chip-count">{groupCounts[g.id]}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="graph-filter">
            <h3 className="graph-filter-title">Site types</h3>
            <div className="graph-chips">
              {CATEGORIES.filter((c) => categoryCounts[c]).map((c) => (
                <button
                  key={c}
                  type="button"
                  className="graph-chip"
                  aria-pressed={categories.has(c)}
                  onClick={() => toggleIn(setCategories, c)}
                >
                  <span className="graph-dot" style={{ backgroundColor: `var(--graph-cat-${c})` }} />
                  <span className="graph-chip-label">{capitalise(c)}</span>
                  <span className="graph-chip-count">{categoryCounts[c]}</span>
                </button>
              ))}
            </div>
          </section>

          <p className="graph-hint">
            Click a site to see its links, or a line to see why two sites are joined.
            Drag to move, scroll to zoom, Esc to step back.
          </p>
        </aside>

        <div className="graph-stage" ref={stageRef}>
          <canvas
            ref={canvasRef}
            className="graph-canvas"
            role="img"
            aria-label={`Network of ${visible.nodeIds.size} heritage sites joined by ${visible.edges.length} links. Use the panel to explore them.`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => { if (!dragRef.current) setHover(null); }}
          />

          {hoveredEdge && (
            <div className="graph-tooltip" role="status">
              <strong>{hoveredEdge.a.name} &amp; {hoveredEdge.b.name}</strong>
              <span>{hoveredEdge.reasons[0].text}</span>
            </div>
          )}

          {visible.edges.length === 0 && graph.nodes.length > 0 && (
            <div className="graph-empty">
              <p>No links match these filters.</p>
              <button type="button" className="graph-btn" onClick={resetFilters}>Show everything</button>
            </div>
          )}

          {mode === 'map' && <span className="graph-mode-note">Sites placed by latitude and longitude</span>}

          <div className="graph-zoom" role="group" aria-label="Zoom">
            <button type="button" onClick={() => zoomBy(1.25)} aria-label="Zoom in"><Icon d="M12 6v12M6 12h12" /></button>
            <button type="button" onClick={() => zoomBy(0.8)} aria-label="Zoom out"><Icon d="M6 12h12" /></button>
            <button type="button" onClick={fitView} aria-label="Fit to screen"><Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></button>
          </div>
        </div>

        <aside className="graph-panel" aria-live="polite">
          {focusEdge ? renderLinkPanel(focusEdge) : focusNode ? renderSitePanel(focusNode) : renderOverview()}
        </aside>
      </div>
    </div>
  );
};

export default GraphVisualization;
