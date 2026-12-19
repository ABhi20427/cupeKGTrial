import React, { useState, useEffect, useMemo } from 'react';
import { useMapContext } from '../../context/MapContext';
import SiteCover from '../SiteCover/SiteCover';
import './CulturalIntelligence.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const CHAPTERS = [
  { id: 'overview', label: 'Overview' },
  { id: 'context', label: 'Historical Context' },
  { id: 'connections', label: 'Connections' },
  { id: 'stories', label: 'Stories & Legends' },
  { id: 'guide', label: 'Visitor Guide' },
];

const slug = (location) => location?.id || location?.name?.toLowerCase().replace(/\s+/g, '-');

// ---------------------------------------------------------------------------
// Offline fallback: used only when the /cultural-analysis endpoint fails.
// ---------------------------------------------------------------------------

const mapPeriodToEra = (period, dynasty) => {
  if (!period) return 'ancient';
  const p = period.toLowerCase();
  const d = (dynasty || '').toLowerCase();

  if (p.includes('bce') || p.includes('bc')) return 'ancient';

  const byDynasty = [
    ['mughal', 'mughal'], ['chola', 'chola'], ['pallava', 'chola'], ['pandyan', 'chola'],
    ['vijayanagara', 'vijayanagara'], ['maurya', 'mauryan'], ['gupta', 'gupta'],
    ['chalukya', 'chalukya'], ['rashtrakuta', 'rashtrakuta'], ['hoysala', 'hoysala'],
    ['chandela', 'chandela'], ['ganga', 'ganga'], ['qutb', 'sultanate'], ['sultanate', 'sultanate'],
    ['sikh', 'sikh'], ['british', 'british'], ['colonial', 'british'], ['modern', 'modern'],
  ];
  const hit = byDynasty.find(([key]) => d.includes(key));
  if (hit) return hit[1];
  if (p.includes('20th century') || p.includes('21st century')) return 'modern';

  const century = parseInt((p.match(/(\d+)(st|nd|rd|th)/) || [])[1], 10);
  if (century <= 6) return 'ancient';
  if (century <= 12) return 'medieval';
  if (century <= 18) return 'mughal';
  if (century === 19) return 'british';
  return 'ancient';
};

const POLITICAL = {
  'Mughal Empire': {
    powerStructure: 'Centralized imperial administration with Persian influences',
    keyFigures: ['Akbar', 'Shah Jahan', 'Aurangzeb'],
    policies: 'Religious tolerance under early Mughals, later orthodox policies',
    militaryStrategy: 'Composite bow cavalry, gunpowder technology, fortified cities',
  },
  'Vijayanagara Empire': {
    powerStructure: 'Decentralized feudal system with strong military organization',
    keyFigures: ['Harihara I', 'Bukka Raya', 'Krishna Deva Raya'],
    policies: 'Hindu revival, patronage of arts, trade promotion',
    militaryStrategy: 'Elephant cavalry, fortified capital, alliance systems',
  },
  'Chandela Dynasty': {
    powerStructure: 'Regional kingdom with temple-centered governance',
    keyFigures: ['Yashovarman', 'Dhanga', 'Vidyadhara'],
    policies: 'Temple patronage, tantric philosophy integration',
    militaryStrategy: 'Cavalry-based armies, hill fort defenses',
  },
};

const ECONOMIC = {
  delhi: {
    tradeRoutes: ['Grand Trunk Road', 'Central Asian routes', 'Deccan trade'],
    primaryCommodities: ['Textiles', 'Spices', 'Precious metals', 'Crafts'],
  },
  hampi: {
    tradeRoutes: ['Arabian Sea ports', 'Deccan plateau', 'South Indian networks'],
    primaryCommodities: ['Diamonds', 'Spices', 'Textiles', 'Horses'],
  },
  'taj-mahal': {
    tradeRoutes: ['Yamuna river trade', 'Agra-Delhi corridor'],
    primaryCommodities: ['Marble', 'Precious stones', 'Luxury goods'],
  },
};

const ARCHITECTURE = {
  'taj-mahal': {
    primaryStyle: 'Indo-Islamic (Mughal)',
    keyFeatures: ['Onion dome', 'Minarets', 'Pietra dura inlay', 'Symmetrical gardens'],
  },
  hampi: {
    primaryStyle: 'Vijayanagara Architecture',
    keyFeatures: ['Pillared halls', 'Gopurams', 'Mandapas', 'Stone chariot'],
  },
  khajuraho: {
    primaryStyle: 'Nagara (North Indian temple)',
    keyFeatures: ['Shikhara towers', 'Sculptural panels', 'Intricate carvings'],
  },
};

const HOOKS = {
  'taj-mahal': "Imagine a love so profound that it created one of the world's most beautiful buildings.",
  hampi: "Step into the ruins of what was once one of the largest cities of the medieval world.",
  khajuraho: 'Discover temples where stone comes alive with stories of human passion and divine spirituality.',
  varanasi: 'Enter a city older than Rome, where time seems to flow differently.',
  konark: 'Behold a temple designed as the chariot of the Sun God, where time itself was captured in stone.',
  delhi: 'Walk through a city that has been the seat of power for over a millennium.',
};

const buildFallbackInsights = (location) => {
  const id = slug(location);
  const isUnesco = (location.tags || []).includes('UNESCO Heritage');
  return {
    historicalContext: {
      era: mapPeriodToEra(location.period, location.dynasty),
      timeframe: location.period || 'Historical Period',
      dynasty: location.dynasty || 'Regional Dynasty',
      politicalContext: POLITICAL[location.dynasty] || {
        powerStructure: 'Regional governance with local administrative systems',
        keyFigures: ['Local rulers and administrators'],
        policies: 'Cultural patronage and regional development',
        militaryStrategy: 'Adapted to local geographical advantages',
      },
      economicContext: ECONOMIC[id] || {
        tradeRoutes: ['Regional trade networks'],
        primaryCommodities: ['Local specialties', 'Agricultural products'],
      },
    },
    culturalSignificance: {
      architecturalStyle: ARCHITECTURE[id] || {
        primaryStyle: 'Regional architectural tradition',
        keyFeatures: ['Local building techniques', 'Regional materials', 'Cultural motifs'],
      },
      artisticInfluences: `Rich artistic traditions reflecting ${location.dynasty || 'local'} cultural values and a synthesis of several artistic traditions.`,
    },
    modernRelevance: {
      preservation: isUnesco
        ? 'UNESCO World Heritage Site with active conservation programs'
        : 'Protected monument under the Archaeological Survey of India',
    },
    culturalConnections: [],
    narrativeElements: {
      openingHook: HOOKS[id] || `Journey into the heart of ${location.name}, where history whispers through ancient stones.`,
      keyStories: location.legends || [],
      characterSpotlight: `The rulers and skilled artisans who created this testament to ${location.dynasty || 'ancient'} culture and craftsmanship.`,
    },
    explorationGuide: {
      bestTimes: 'Early morning or late afternoon for the best light and fewer crowds',
      photographyTips: 'Focus on architectural details and the play of light and shadow',
      culturalEtiquette: 'Respect religious customs and dress appropriately',
      hiddenGems: 'Look for lesser-known carvings and details often missed by visitors',
      localInsights: 'Local guides can share oral traditions and stories',
    },
  };
};

const fetchInsights = async (location) => {
  try {
    const response = await fetch(`${API_BASE}/cultural-analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationId: location?.id || 'unknown',
        locationName: location?.name || 'Heritage Site',
        dynasty: location?.dynasty || 'Historical Period',
        period: location?.period || 'Ancient Times',
        description: location?.description || 'A significant cultural heritage site',
      }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn('Cultural analysis unavailable, using offline summary:', error.message);
    return buildFallbackInsights(location);
  }
};

// Related sites from the loaded locations: same dynasty first, then same category.
const findRelatedSites = (location, locations) => {
  if (!location) return [];
  const others = locations.filter(l => l.id !== location.id);
  const groups = [];
  if (location.dynasty) {
    const sameDynasty = others.filter(l => l.dynasty === location.dynasty);
    if (sameDynasty.length) {
      groups.push({ title: `Also built under the ${location.dynasty}`, locations: sameDynasty.slice(0, 4) });
    }
  }
  const shown = new Set(groups.flatMap(g => g.locations.map(l => l.id)));
  const sameCategory = others.filter(l => l.category === location.category && !shown.has(l.id));
  if (sameCategory.length) {
    groups.push({ title: `Other ${location.category} sites`, locations: sameCategory.slice(0, 4) });
  }
  return groups;
};

// Strength of a site's ties to the current route, 0–100.
const routeConnectionStrength = (location, route) => {
  if (!route?.locations?.length) return null;
  let strength = 0;
  route.locations.forEach(r => {
    if (r.dynasty && r.dynasty === location.dynasty) strength += 30;
    if (r.period && r.period === location.period) strength += 20;
    if (r.category === location.category) strength += 15;
    strength += (r.tags || []).filter(t => (location.tags || []).includes(t)).length * 5;
  });
  return Math.min(strength, 100);
};

// ---------------------------------------------------------------------------

const CulturalIntelligence = ({ selectedLocation, currentRoute, isVisible, onClose }) => {
  const { locations, selectLocation } = useMapContext();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeChapter, setActiveChapter] = useState('overview');

  useEffect(() => {
    if (!selectedLocation || !isVisible) return undefined;
    let cancelled = false;
    setLoading(true);
    fetchInsights(selectedLocation).then(result => {
      if (!cancelled) { setInsights(result); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [selectedLocation, isVisible]);

  useEffect(() => {
    if (!isVisible) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isVisible, onClose]);

  const related = useMemo(() => findRelatedSites(selectedLocation, locations), [selectedLocation, locations]);
  const strength = useMemo(
    () => (selectedLocation ? routeConnectionStrength(selectedLocation, currentRoute) : null),
    [selectedLocation, currentRoute]
  );

  if (!isVisible) return null;

  const location = selectedLocation || { name: 'Heritage Site' };
  const sub = [location.period, location.dynasty].filter(Boolean).join(' · ');

  const openSite = (site) => {
    onClose();
    selectLocation(site);
  };

  return (
    <div className="cultural-intelligence-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <article className="cultural-intelligence-panel" role="dialog" aria-modal="true" aria-labelledby="ci-title">
        <header className="ci-header">
          <SiteCover
            location={location}
            src={location.isOverview ? [] : undefined}
            size="hero"
            showCredit
            className="ci-cover"
          >
            <span className="ui-kicker ci-kicker">Cultural Intelligence</span>
            <h2 id="ci-title" className="ci-title">{location.name}</h2>
            {sub && <p className="ci-sub">{sub}</p>}
          </SiteCover>
          <button className="close-btn ui-icon-btn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="ci-body">
          <nav className="ci-toc" aria-label="Chapters">
            {CHAPTERS.map((c, i) => (
              <button
                key={c.id}
                className={`tab ci-toc-item ${activeChapter === c.id ? 'active' : ''}`}
                onClick={() => setActiveChapter(c.id)}
                aria-current={activeChapter === c.id ? 'true' : undefined}
              >
                <span className="ci-toc-num">{String(i + 1).padStart(2, '0')}</span>
                {c.label}
              </button>
            ))}
            {strength !== null && (
              <div className="connection-strength">
                <span className="ci-meta-label">Ties to your route</span>
                <div className="strength-bar"><div className="strength-fill" style={{ width: `${strength}%` }} /></div>
                <span className="ci-meta-value">{strength}%</span>
              </div>
            )}
          </nav>

          <div className="ci-content">
            {loading || !insights ? (
              <div className="loading-state">
                <span className="ui-spinner" />
                <p>Reading the record…</p>
              </div>
            ) : (
              <>
                {activeChapter === 'overview' && <OverviewSection insights={insights} />}
                {activeChapter === 'context' && <ContextSection context={insights.historicalContext} />}
                {activeChapter === 'connections' && <ConnectionsSection groups={related} onOpen={openSite} />}
                {activeChapter === 'stories' && <StoriesSection narratives={insights.narrativeElements} />}
                {activeChapter === 'guide' && <GuideSection guide={insights.explorationGuide} />}
              </>
            )}
          </div>
        </div>
      </article>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Chapters
// ---------------------------------------------------------------------------

const Chapter = ({ title, children }) => (
  <section className="ci-chapter">
    <h3 className="ci-chapter-title">{title}</h3>
    {children}
  </section>
);

const OverviewSection = ({ insights }) => {
  const arch = insights.culturalSignificance?.architecturalStyle || {};
  const ctx = insights.historicalContext || {};
  return (
    <Chapter title="Overview">
      <p className="ci-lede">{insights.narrativeElements?.openingHook}</p>
      <dl className="ci-facts">
        <div><dt>Style</dt><dd>{arch.primaryStyle}</dd></div>
        <div><dt>Era</dt><dd className="ci-cap">{ctx.era}</dd></div>
        <div><dt>Dynasty</dt><dd>{ctx.dynasty}</dd></div>
        <div><dt>Status</dt><dd>{insights.modernRelevance?.preservation}</dd></div>
      </dl>
      {arch.keyFeatures?.length > 0 && (
        <>
          <h4 className="ci-subhead">Key features</h4>
          <ul className="ci-list">{arch.keyFeatures.map(f => <li key={f}>{f}</li>)}</ul>
        </>
      )}
      <p>{insights.culturalSignificance?.artisticInfluences}</p>
    </Chapter>
  );
};

const ContextSection = ({ context }) => {
  const pol = context?.politicalContext || {};
  const eco = context?.economicContext || {};
  return (
    <Chapter title="Historical Context">
      <h4 className="ci-subhead">Power and politics</h4>
      <p>{pol.powerStructure}</p>
      <dl className="ci-facts">
        <div><dt>Key figures</dt><dd>{(pol.keyFigures || []).join(', ')}</dd></div>
        <div><dt>Policies</dt><dd>{pol.policies}</dd></div>
        <div><dt>Military</dt><dd>{pol.militaryStrategy}</dd></div>
      </dl>
      <div className="ci-columns">
        <div>
          <h4 className="ci-subhead">Trade routes</h4>
          <ul className="ci-list">{(eco.tradeRoutes || []).map(r => <li key={r}>{r}</li>)}</ul>
        </div>
        <div>
          <h4 className="ci-subhead">Goods traded</h4>
          <ul className="ci-list">{(eco.primaryCommodities || []).map(c => <li key={c}>{c}</li>)}</ul>
        </div>
      </div>
    </Chapter>
  );
};

const ConnectionsSection = ({ groups, onOpen }) => (
  <Chapter title="Connections">
    {groups.length === 0 && <p>No closely related sites are in the collection yet.</p>}
    {groups.map(group => (
      <div key={group.title} className="connection-group">
        <h4 className="ci-subhead">{group.title}</h4>
        <ul className="ci-related">
          {group.locations.map(site => (
            <li key={site.id}>
              <button className="ci-related-item" onClick={() => onOpen(site)}>
                <SiteCover location={site} size="thumb" />
                <span className="ci-related-text">
                  <span className="ci-related-name">{site.name}</span>
                  <span className="ci-related-period">{site.period}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </Chapter>
);

const StoriesSection = ({ narratives }) => {
  const stories = narratives?.keyStories || [];
  return (
    <Chapter title="Stories & Legends">
      <p className="ci-lede">{narratives?.openingHook}</p>
      {stories.length === 0 && <p>Local legends for this site are still being collected.</p>}
      {stories.map((story, i) => (
        <figure key={i} className="story-card">
          <blockquote>{story.description || story}</blockquote>
          {story.title && <figcaption>{story.title}</figcaption>}
        </figure>
      ))}
      {narratives?.characterSpotlight && (
        <>
          <h4 className="ci-subhead">The makers</h4>
          <p>{narratives.characterSpotlight}</p>
        </>
      )}
    </Chapter>
  );
};

const GUIDE_LABELS = [
  ['bestTimes', 'When to go'],
  ['photographyTips', 'Photography'],
  ['culturalEtiquette', 'Etiquette'],
  ['hiddenGems', 'Easy to miss'],
  ['localInsights', 'Local knowledge'],
];

const GuideSection = ({ guide }) => (
  <Chapter title="Visitor Guide">
    <dl className="ci-facts ci-facts--stacked">
      {GUIDE_LABELS.filter(([k]) => guide?.[k]).map(([k, label]) => (
        <div key={k}><dt>{label}</dt><dd>{guide[k]}</dd></div>
      ))}
    </dl>
  </Chapter>
);

export default CulturalIntelligence;
