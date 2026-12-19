import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useMapContext } from '../../context/MapContext';
import { explainConnection, routeMembership } from '../../utils/siteConnections';
import './GraphVisualization.css';

const DYNASTIES = [
  'Mughal Empire', 'Vijayanagara Empire', 'Chandela Dynasty', 'Eastern Ganga Dynasty',
  'Satavahana and Vakataka', 'Rashtrakuta Dynasty', 'Delhi Sultanate',
];

// Colours come from the design tokens so the graph follows the rest of the app.
const readPalette = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  const category = {
    religious: v('--cat-religious'),
    historical: v('--cat-historical'),
    cultural: v('--cat-cultural'),
    natural: v('--cat-natural'),
    educational: v('--cat-educational'),
    default: v('--gallery-muted'),
  };
  const cycle = [category.religious, category.historical, category.cultural, category.natural,
    category.educational, v('--gallery-accent'), category.default];
  const dynasty = Object.fromEntries(DYNASTIES.map((d, i) => [d, cycle[i % cycle.length]]));
  dynasty.default = category.default;
  return {
    category,
    dynasty,
    edge: {
      dynasty: v('--gallery-accent'), style: category.historical, circuit: category.cultural,
      faith: category.cultural, river: category.educational, route: category.educational,
      nearby: category.natural, other: v('--gallery-muted'),
    },
    ink: v('--gallery-ink'),
    muted: v('--gallery-muted'),
    bg: v('--gallery-bg'),
    accent: v('--gallery-accent'),
    font: v('--font-body') || 'sans-serif',
  };
};

const LINK_LEGEND = [
  ['dynasty', 'Same dynasty'],
  ['style', 'Same architecture'],
  ['circuit', 'Pilgrimage circuit or faith'],
  ['river', 'Same river or route'],
  ['nearby', 'Close together'],
];

const GraphVisualization = ({ isVisible, onNodeClick, onClose }) => {
  const canvasRef = useRef(null);
  const { locations, routes, selectedLocation, selectLocation } = useMapContext();
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [hoveredEdge, setHoveredEdge] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [draggedNode, setDraggedNode] = useState(null);
  const [viewTransform, setViewTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const animationRef = useRef(null);
  const latestRef = useRef({ updatePhysics: () => {}, draw: () => {} });
  const [showLegend, setShowLegend] = useState(true);
  const [filterBy, setFilterBy] = useState('all'); // all, dynasty, category, period
  
  const [colors, setColors] = useState(readPalette);

  useEffect(() => {
    if (isVisible) setColors(readPalette());
  }, [isVisible]);

  // Initialize graph data once the canvas exists (it is only rendered while visible)
  useEffect(() => {
    if (isVisible && locations.length > 0) {
      initializeGraph();
    }
  }, [locations, routes, isVisible]);

  // Start animation loop
  useEffect(() => {
    if (isVisible && nodes.length > 0) {
      startAnimation();
    } else {
      stopAnimation();
    }
    
    return () => stopAnimation();
  }, [isVisible, nodes.length]);

  const initializeGraph = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Match the drawing surface to the displayed size so clicks land on nodes.
    const stage = canvas.parentElement;
    if (stage && stage.clientWidth > 0 && stage.clientHeight > 0) {
      canvas.width = stage.clientWidth;
      canvas.height = stage.clientHeight;
    }

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Create nodes from locations
    const newNodes = locations.map((location, index) => {
      const angle = (index / locations.length) * Math.PI * 2;
      const radius = Math.min(centerX, centerY) * 0.6;
      
      return {
        id: location.id,
        name: location.name,
        category: location.category,
        dynasty: location.dynasty,
        period: location.period,
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        targetX: centerX + Math.cos(angle) * radius,
        targetY: centerY + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        radius: 25,
        mass: 1,
        connections: 0,
        data: location
      };
    });

    // Link sites that share something meaningful, and keep the reasons for the "why" card.
    const routesBySite = routeMembership(routes, locations);
    const newEdges = [];
    newNodes.forEach((node1, i) => {
      newNodes.forEach((node2, j) => {
        if (i >= j) return;
        const link = explainConnection(node1.data, node2.data, { routesBySite });
        if (!link.linked) return;
        newEdges.push({
          id: `${node1.id}|${node2.id}`,
          source: node1.id,
          target: node2.id,
          strength: link.strength,
          primary: link.primary,
          reasons: link.reasons,
          sourceNode: node1,
          targetNode: node2,
        });
        node1.connections++;
        node2.connections++;
      });
    });

    // Adjust node sizes based on connections
    newNodes.forEach(node => {
      node.radius = Math.max(7, Math.min(16, 6 + node.connections * 0.4));
    });

    setNodes(newNodes);
    setEdges(newEdges);
    setSelectedEdge(null);
    setHoveredEdge(null);
  };

  const startAnimation = () => {
    // Read the latest draw/physics each frame, so zoom, hover and selection are never stale.
    const animate = () => {
      latestRef.current.updatePhysics();
      latestRef.current.draw();
      animationRef.current = requestAnimationFrame(animate);
    };
    animate();
  };

  const stopAnimation = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  };

  const updatePhysics = () => {
    const damping = 0.85;
    const repulsionStrength = 6000;
    const attractionStrength = 0.002;
    const centeringForce = 0.01;
    const maxSpeed = 8;

    setNodes(prevNodes => {
      const newNodes = [...prevNodes];
      
      // Apply forces
      newNodes.forEach((node, i) => {
        if (node.id === draggedNode?.id) return; // Skip dragged node
        
        let fx = 0, fy = 0;
        
        // Repulsion from other nodes
        newNodes.forEach((other, j) => {
          if (i === j) return;
          const dx = node.x - other.x;
          const dy = node.y - other.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance > 0) {
            const force = repulsionStrength / (distance * distance);
            fx += (dx / distance) * force;
            fy += (dy / distance) * force;
          }
        });
        
        // Attraction along edges
        edges.forEach(edge => {
          // Both ends are pulled toward each other (dx/dy already point at the other node).
          let other = null;
          if (edge.sourceNode.id === node.id) {
            other = edge.targetNode;
          } else if (edge.targetNode.id === node.id) {
            other = edge.sourceNode;
          }
          
          if (other) {
            const dx = other.x - node.x;
            const dy = other.y - node.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const idealDistance = 150 * (1 - edge.strength * 0.5);
            
            if (distance > idealDistance) {
              const force = attractionStrength * edge.strength * (distance - idealDistance);
              fx += (dx / distance) * force;
              fy += (dy / distance) * force;
            }
          }
        });
        
        // Centering force
        const canvas = canvasRef.current;
        if (canvas) {
          const centerX = canvas.width / 2;
          const centerY = canvas.height / 2;
          const dx = centerX - node.x;
          const dy = centerY - node.y;
          fx += dx * centeringForce;
          fy += dy * centeringForce;
        }
        
        // Update velocity and position
        node.vx = Math.max(-maxSpeed, Math.min(maxSpeed, (node.vx + fx) * damping));
        node.vy = Math.max(-maxSpeed, Math.min(maxSpeed, (node.vy + fy) * damping));
        
        node.x += node.vx;
        node.y += node.vy;
        
        // Boundary constraints
        if (canvas) {
          const margin = node.radius;
          node.x = Math.max(margin, Math.min(canvas.width - margin, node.x));
          node.y = Math.max(margin, Math.min(canvas.height - margin, node.y));
        }
      });
      
      return newNodes;
    });
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Apply transform
    ctx.save();
    ctx.translate(viewTransform.x, viewTransform.y);
    ctx.scale(viewTransform.scale, viewTransform.scale);
    
    // Draw edges
    edges.forEach(edge => {
      if (shouldShowEdge(edge)) {
        drawEdge(ctx, edge);
      }
    });
    
    // Draw nodes
    nodes.forEach(node => {
      if (shouldShowNode(node)) {
        drawNode(ctx, node);
      }
    });
    
    ctx.restore();
  };

  const shouldShowNode = (node) => {
    if (filterBy === 'all') return true;
    if (filterBy === 'dynasty') return node.dynasty;
    if (filterBy === 'category') return node.category;
    if (filterBy === 'period') return node.period;
    return true;
  };

  const shouldShowEdge = (edge) => {
    return shouldShowNode(edge.sourceNode) && shouldShowNode(edge.targetNode);
  };

  const drawEdge = (ctx, edge) => {
    const { sourceNode, targetNode, strength, primary } = edge;
    const isSelected = selectedEdge?.id === edge.id;
    const isHovered = hoveredEdge?.id === edge.id;
    const touchesSelectedNode = selectedLocation && (sourceNode.id === selectedLocation.id || targetNode.id === selectedLocation.id);
    const somethingFocused = selectedEdge || selectedLocation;

    ctx.beginPath();
    ctx.moveTo(sourceNode.x, sourceNode.y);
    ctx.lineTo(targetNode.x, targetNode.y);

    let alpha = 0.4;
    if (isSelected || isHovered) alpha = 1;
    else if (touchesSelectedNode && !selectedEdge) alpha = 0.85;
    else if (somethingFocused) alpha = 0.12;

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = isSelected ? colors.accent : (colors.edge[primary] || colors.edge.other);
    ctx.lineWidth = isSelected ? 4 : isHovered ? 3 : 1 + 2 * strength;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  const drawNode = (ctx, node) => {
    const isSelected = selectedLocation?.id === node.id;
    const isHovered = hoveredNode?.id === node.id;
    
    // Node color based on current filter
    let nodeColor = colors.category.default;
    if (filterBy === 'dynasty') {
      nodeColor = colors.dynasty[node.dynasty] || colors.dynasty.default;
    } else if (filterBy === 'category') {
      nodeColor = colors.category[node.category] || colors.category.default;
    } else {
      nodeColor = colors.category[node.category] || colors.category.default;
    }
    
    // Node
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
    ctx.fillStyle = nodeColor;
    ctx.globalAlpha = isSelected || isHovered ? 1 : 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Ring: accent when selected, ink when hovered, background otherwise
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius + (isSelected ? 3 : 0), 0, Math.PI * 2);
    ctx.strokeStyle = isSelected ? colors.accent : isHovered ? colors.ink : colors.bg;
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.stroke();

    // Label beneath the node
    ctx.fillStyle = isSelected || isHovered ? colors.ink : colors.muted;
    ctx.font = `${isHovered || isSelected ? 600 : 500} ${isHovered || isSelected ? 13 : 11}px ${colors.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(node.name, node.x, node.y + node.radius + 6);

    if (isHovered || isSelected) {
      ctx.font = `400 10px ${colors.font}`;
      ctx.fillStyle = colors.muted;
      ctx.fillText(`${node.connections} connections`, node.x, node.y + node.radius + 22);
    }
  };

  // Pointer position in graph coordinates
  const toGraph = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - viewTransform.x) / viewTransform.scale,
      y: (e.clientY - rect.top - viewTransform.y) / viewTransform.scale,
    };
  };

  const nodeAt = ({ x, y }) => nodes.find((node) => Math.hypot(x - node.x, y - node.y) < node.radius + 2);

  // Nearest visible edge within a few screen pixels of the pointer.
  const edgeAt = ({ x, y }) => {
    const tolerance = 6 / viewTransform.scale;
    let best = null;
    let bestDist = tolerance;
    edges.forEach((edge) => {
      if (!shouldShowEdge(edge)) return;
      const { x: x1, y: y1 } = edge.sourceNode;
      const { x: x2, y: y2 } = edge.targetNode;
      const len2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const t = len2 ? Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / len2)) : 0;
      const d = Math.hypot(x - (x1 + t * (x2 - x1)), y - (y1 + t * (y2 - y1)));
      if (d < bestDist) { bestDist = d; best = edge; }
    });
    return best;
  };

  // Mouse event handlers
  const handleMouseDown = (e) => {
    if (!canvasRef.current) return;
    const point = toGraph(e);
    const clickedNode = nodeAt(point);

    if (clickedNode) {
      setDraggedNode(clickedNode);
      setSelectedEdge(null);
      selectLocation(clickedNode.data);
      if (onNodeClick) onNodeClick(clickedNode.data);
      return;
    }

    const clickedEdge = edgeAt(point);
    if (clickedEdge) {
      setSelectedEdge(clickedEdge);
      return;
    }

    setSelectedEdge(null);
    setIsDragging(true);
    setLastMousePos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isDragging) {
      const dx = e.clientX - lastMousePos.x;
      const dy = e.clientY - lastMousePos.y;
      setViewTransform(prev => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
      return;
    }

    const point = toGraph(e);
    if (draggedNode) {
      // Move the node object itself, so edges (which hold references to it) follow.
      draggedNode.x = point.x;
      draggedNode.y = point.y;
      draggedNode.vx = 0;
      draggedNode.vy = 0;
      return;
    }

    const overNode = nodeAt(point);
    const overEdge = overNode ? null : edgeAt(point);
    setHoveredNode(overNode || null);
    setHoveredEdge(overEdge || null);
    canvas.style.cursor = overNode || overEdge ? 'pointer' : 'default';
  };

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDraggedNode(null);
  }, []);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const scaleChange = e.deltaY > 0 ? 0.9 : 1.1;
    
    setViewTransform(prev => ({
      ...prev,
      scale: Math.max(0.1, Math.min(3, prev.scale * scaleChange))
    }));
  }, []);

  // Attach listeners once per opening; they call the latest handlers through latestRef.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!isVisible || !canvas) return undefined;

    const handlers = {
      mousedown: (e) => latestRef.current.handleMouseDown(e),
      mousemove: (e) => latestRef.current.handleMouseMove(e),
      mouseup: (e) => latestRef.current.handleMouseUp(e),
      wheel: (e) => latestRef.current.handleWheel(e),
    };
    Object.entries(handlers).forEach(([type, fn]) => canvas.addEventListener(type, fn, type === 'wheel' ? { passive: false } : undefined));
    return () => Object.entries(handlers).forEach(([type, fn]) => canvas.removeEventListener(type, fn));
  }, [isVisible]);

  // Reset view
  const resetView = () => {
    setViewTransform({ x: 0, y: 0, scale: 1 });
  };

  latestRef.current = { updatePhysics, draw, handleMouseDown, handleMouseMove, handleMouseUp, handleWheel };

  if (!isVisible) return null;

  const selectedNode = selectedLocation && nodes.find(n => n.id === selectedLocation.id);
  const selectedLinks = selectedNode
    ? edges
      .filter((edge) => edge.sourceNode.id === selectedNode.id || edge.targetNode.id === selectedNode.id)
      .map((edge) => ({ edge, other: edge.sourceNode.id === selectedNode.id ? edge.targetNode : edge.sourceNode }))
      .sort((a, b) => b.edge.strength - a.edge.strength)
    : [];
  const legendColours = filterBy === 'dynasty'
    ? DYNASTIES.map(d => [d, colors.dynasty[d]])
    : ['religious', 'historical', 'cultural', 'natural', 'educational'].map(c => [c, colors.category[c]]);

  return (
    <div className="graph-visualization" role="dialog" aria-modal="true" aria-labelledby="graph-title">
      <header className="graph-header">
        <div>
          <span className="ui-kicker graph-kicker">Knowledge graph</span>
          <h2 id="graph-title">How the sites connect</h2>
        </div>
        <div className="graph-controls">
          <select
            value={filterBy}
            onChange={(e) => setFilterBy(e.target.value)}
            className="filter-select"
            aria-label="Colour and filter nodes"
          >
            <option value="all">All connections</option>
            <option value="dynasty">By dynasty</option>
            <option value="category">By category</option>
            <option value="period">By period</option>
          </select>
          <button onClick={() => setShowLegend(!showLegend)} className="graph-btn legend-toggle" aria-pressed={showLegend}>
            Legend
          </button>
          <button onClick={resetView} className="graph-btn reset-view">Reset view</button>
          <button onClick={onClose} className="close-graph ui-icon-btn" aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <div className="graph-stage">
        <canvas ref={canvasRef} width={800} height={600} className="graph-canvas" />

        {showLegend && (
          <aside className="graph-legend">
            <h3>{filterBy === 'dynasty' ? 'Dynasties' : 'Categories'}</h3>
            <ul className="legend-items">
              {legendColours.map(([name, colour]) => (
                <li key={name} className="legend-item">
                  <span className="legend-color" style={{ backgroundColor: colour }} />
                  <span className="legend-name">{name}</span>
                </li>
              ))}
            </ul>

            <h3>Links</h3>
            <ul className="legend-items">
              {LINK_LEGEND.map(([kind, label]) => (
                <li key={kind} className="legend-item">
                  <span className="legend-line" style={{ backgroundColor: colors.edge[kind] }} />{label}
                </li>
              ))}
            </ul>

            <p className="interaction-help">Click a line to see why two sites are linked. Click a site to open it. Drag to move, scroll to zoom.</p>
          </aside>
        )}

        {selectedEdge ? (
          <aside className="connection-card" aria-live="polite">
            <button type="button" className="connection-close" onClick={() => setSelectedEdge(null)} aria-label="Close">×</button>
            <span className="ui-kicker graph-kicker">Why they're linked</span>
            <h3 className="connection-title">
              {selectedEdge.sourceNode.name} <span aria-hidden="true">↔</span> {selectedEdge.targetNode.name}
            </h3>
            <ul className="connection-reasons">
              {selectedEdge.reasons.map((reason) => (
                <li key={reason.text} className={reason.weight >= 0.5 ? 'is-strong' : ''}>
                  <span className="legend-line" style={{ backgroundColor: colors.edge[reason.kind] || colors.edge.other }} />
                  {reason.text}
                </li>
              ))}
            </ul>
            <div className="connection-actions">
              {[selectedEdge.sourceNode, selectedEdge.targetNode].map((node) => (
                <button key={node.id} type="button" className="graph-btn" onClick={() => { selectLocation(node.data); onClose(); }}>
                  Open {node.name}
                </button>
              ))}
            </div>
          </aside>
        ) : selectedNode && selectedLinks.length > 0 && (
          <aside className="connection-card">
            <span className="ui-kicker graph-kicker">{selectedNode.name} is linked to</span>
            <ul className="connection-list">
              {selectedLinks.map(({ edge, other }) => (
                <li key={edge.id}>
                  <button type="button" onClick={() => setSelectedEdge(edge)}>
                    <strong>{other.name}</strong>
                    <span>{edge.reasons[0].text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      <footer className="graph-stats">
        <div className="stat"><span className="stat-value">{nodes.length}</span><span className="stat-label">Sites</span></div>
        <div className="stat"><span className="stat-value">{edges.length}</span><span className="stat-label">Connections</span></div>
        {selectedNode && (
          <div className="stat"><span className="stat-value">{selectedNode.connections || 0}</span><span className="stat-label">Linked to {selectedNode.name}</span></div>
        )}
      </footer>
    </div>
  );
};

export default GraphVisualization;
