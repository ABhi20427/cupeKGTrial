import React, { useState, useEffect, useMemo } from 'react';
import { Polyline, CircleMarker } from 'react-leaflet';
import './RouteVisualizer.css';

const DRAW_DURATION_MS = 2000;

// Accepts [lat, lng] or { lat, lng }; returns [lat, lng] or null.
const toLatLng = (coord) => {
  if (!coord) return null;
  const [lat, lng] = Array.isArray(coord) ? coord : [coord.lat, coord.lng];
  const a = parseFloat(lat);
  const b = parseFloat(lng);
  return Number.isNaN(a) || Number.isNaN(b) ? null : [a, b];
};

const RouteVisualizer = ({ route }) => {
  const [progress, setProgress] = useState(1);

  const path = useMemo(
    () => (route?.path || []).map(toLatLng).filter(Boolean),
    [route]
  );

  const stations = useMemo(
    () => (route?.locations || []).map((loc) => toLatLng(loc.coordinates)).filter(Boolean),
    [route]
  );

  // Draw the line progressively when a new route arrives.
  useEffect(() => {
    if (!route) return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / DRAW_DURATION_MS, 1);
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    setProgress(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [route]);

  if (!route || path.length === 0) return null;

  const visible = progress >= 1 ? path : path.slice(0, Math.max(2, Math.ceil(path.length * progress)));
  const head = progress < 1 ? visible[visible.length - 1] : null;

  return (
    <>
      <Polyline positions={path} pathOptions={{ className: 'route-path route-path--ghost', weight: 3 }} />
      <Polyline positions={visible} pathOptions={{ className: 'route-path', weight: 3, lineJoin: 'round', lineCap: 'round' }} />
      {stations.map((center, i) => (
        <CircleMarker key={i} center={center} radius={6} pathOptions={{ className: 'route-station', weight: 2 }} />
      ))}
      {head && <CircleMarker center={head} radius={6} pathOptions={{ className: 'route-head', weight: 2 }} />}
    </>
  );
};

export default RouteVisualizer;
