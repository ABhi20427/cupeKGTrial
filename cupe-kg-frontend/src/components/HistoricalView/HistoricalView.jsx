import React, { useState, useEffect } from 'react';
import SiteCover from '../SiteCover/SiteCover';
import './HistoricalView.css';

const HISTORICAL_DIR = '/assets/images/historical';

const BASE_FEATURES = [
  'Complete architectural structures',
  'Active religious ceremonies',
  'Bustling marketplace activity',
  'Royal processions and festivals',
];

const DYNASTY_FEATURES = [
  ['Mughal', ['Ornate gardens with fountains', 'Imperial court gatherings', 'Intricate marble inlay work', 'Persian-style architectural elements']],
  ['Vijayanagara', ['Grand temple complexes', 'Stone chariot processions', 'A great bazaar trading hub', 'Royal elephant stables']],
  ['Chola', ['Towering temple gopurams', 'Bronze sculpture workshops', 'Classical dance performances', 'Irrigation canal systems']],
];

const CULTURAL_LIFE = [
  'Religious festivals and ceremonies',
  'Traditional arts and crafts',
  'Cultural performances and music',
  'Trade and commerce',
  'Royal patronage of the arts',
];

const siteId = (location) => location.id || location.name.toLowerCase().replace(/\s+/g, '-');

// Reconstructions in order of preference; SiteCover skips files that are missing or placeholders.
const historicalSources = (location, context) => {
  const id = siteId(location);
  const era = (context.era || '').toLowerCase();
  // Era-specific files are named by dynasty (e.g. agra-mughal-prime.jpg), never by BCE/CE.
  const eraFile = era && !['bce', 'ce', 'unknown'].includes(era) ? [`${HISTORICAL_DIR}/${id}-${era}-prime.jpg`] : [];
  // The documented historical image (an old photograph or painting) comes first.
  return [
    `${HISTORICAL_DIR}/${id}-historical.jpg`,
    ...eraFile,
    `${HISTORICAL_DIR}/${id}-prime.jpg`,
  ];
};

const featuresFor = (dynasty = '') => {
  const extra = DYNASTY_FEATURES.find(([key]) => dynasty.includes(key));
  return extra ? extra[1] : BASE_FEATURES;
};

const HistoricalView = ({ location, historicalContext, isVisible, onClose }) => {
  const [comparisonMode, setComparisonMode] = useState(false);

  useEffect(() => {
    setComparisonMode(false);
  }, [location, historicalContext]);

  useEffect(() => {
    if (!isVisible) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isVisible, onClose]);

  if (!isVisible || !location || !historicalContext) return null;

  const { dynasty, era, timeframe } = historicalContext;
  const sources = historicalSources(location, historicalContext);
  const features = featuresFor(location.dynasty);

  return (
    <div className="historical-view visible" role="dialog" aria-modal="true" aria-labelledby="hv-title">
      <div className="historical-view-header">
        <div className="view-mode-toggle" role="tablist">
          <button
            role="tab"
            aria-selected={!comparisonMode}
            className={`mode-btn ${!comparisonMode ? 'active' : ''}`}
            onClick={() => setComparisonMode(false)}
          >
            In its prime
          </button>
          <button
            role="tab"
            aria-selected={comparisonMode}
            className={`mode-btn ${comparisonMode ? 'active' : ''}`}
            onClick={() => setComparisonMode(true)}
          >
            Then and now
          </button>
        </div>
        <button className="close-historical ui-icon-btn" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="historical-content">
        <div className={`image-section ${comparisonMode ? 'comparison' : ''}`}>
          {!comparisonMode ? (
            <figure className="hv-figure">
              <SiteCover location={location} src={sources} creditId={`historical/${siteId(location)}`} showCredit size="hero" className="hv-image" />
              <figcaption className="hv-caption">
                {timeframe}{(location.dynasty || dynasty) && ` · ${location.dynasty || dynasty}`}
              </figcaption>
            </figure>
          ) : (
            <div className="comparison-container">
              <figure className="comparison-panel">
                <SiteCover location={location} src={sources} creditId={`historical/${siteId(location)}`} showCredit size="hero" className="hv-image" />
                <figcaption className="comparison-label">Then · {timeframe}</figcaption>
              </figure>
              <figure className="comparison-panel">
                <SiteCover location={location} size="hero" className="hv-image" />
                <figcaption className="comparison-label">Today</figcaption>
              </figure>
            </div>
          )}
        </div>

        <article className="historical-info">
          <span className="ui-kicker hv-kicker">{era ? `${era} era` : 'History'}</span>
          <h2 id="hv-title">{location.name} in its prime</h2>
          <p className="historical-description">
            During the {location.dynasty || dynasty || 'ancient period'}, {location.name} was at the height of its
            cultural and architectural significance, alive with its original structures, community life and
            ceremony.
          </p>

          <div className="feature-grid">
            <section>
              <h3>Architecture</h3>
              <ul>{features.slice(0, 4).map(f => <li key={f}>{f}</li>)}</ul>
            </section>
            <section>
              <h3>Daily life</h3>
              <ul>{CULTURAL_LIFE.map(f => <li key={f}>{f}</li>)}</ul>
            </section>
          </div>

          {location.history && (
            <section className="historical-context">
              <h3>Background</h3>
              <p>{location.history}</p>
            </section>
          )}
        </article>
      </div>
    </div>
  );
};

export default HistoricalView;
