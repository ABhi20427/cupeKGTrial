import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTranslatedText } from '../../utils/translationHelper';
import { useMapContext } from '../../context/MapContext';
import SiteCover from '../SiteCover/SiteCover';
import './InfoPanel.css';

const TranslatedText = ({ text }) => {
  const { translatedText } = useTranslatedText(text || '');
  return <>{translatedText}</>;
};

const TABS = ['history', 'culture', 'stories'];

const InfoPanel = ({ onClose, onOpen, onCulturalIntelligence, onExploreRoute }) => {
  const { selectedLocation, locationData, isLoading, clearSelections } = useMapContext();
  const isOpen = !!selectedLocation;
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('history');
  const [isRendered, setIsRendered] = useState(false);
  const [sheetFull, setSheetFull] = useState(false);

  const { translatedText: translatedName } = useTranslatedText(selectedLocation?.name || '');
  const { translatedText: translatedHistory } = useTranslatedText(locationData?.history || '');
  const { translatedText: translatedPeriod } = useTranslatedText(locationData?.period || '');
  const { translatedText: translatedDynasty } = useTranslatedText(locationData?.dynasty || '');

  // Keep the panel mounted while its slide-out transition runs.
  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      onOpen?.();
      return undefined;
    }
    const timer = setTimeout(() => setIsRendered(false), 260);
    return () => clearTimeout(timer);
  }, [isOpen, onOpen]);

  useEffect(() => {
    if (selectedLocation) {
      setActiveTab('history');
      setSheetFull(false);
    }
  }, [selectedLocation]);

  if (!isRendered && !isOpen) return null;

  const handleClose = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
    clearSelections();
    onClose?.();
  };

  const tabLabel = (tab) =>
    tab === 'stories' ? t('infoPanel.tabs.stories', 'Stories') : t(`infoPanel.tabs.${tab}`);

  const renderTabContent = () => {
    if (isLoading) {
      return (
        <div className="info-loading">
          <div className="ui-spinner" />
        </div>
      );
    }
    if (!locationData) return null;

    switch (activeTab) {
      case 'history':
        return (
          <div className="tab-content history-body">
            <p>{translatedHistory}</p>
            <dl className="fact-box">
              <div>
                <dt>Period</dt>
                <dd>{translatedPeriod}</dd>
              </div>
              {locationData.dynasty && (
                <div>
                  <dt>Dynasty</dt>
                  <dd>{translatedDynasty}</dd>
                </div>
              )}
            </dl>
          </div>
        );
      case 'culture':
        return (
          <div className="tab-content">
            <ol className="culture-facts">
              {(locationData.culturalFacts || []).map((fact, index) => (
                <li key={index}>
                  <TranslatedText text={fact} />
                </li>
              ))}
            </ol>
          </div>
        );
      case 'stories':
        return (
          <div className="tab-content story-container">
            {(locationData.legends || []).map((legend, index) => (
              <figure className="story" key={index}>
                <blockquote>
                  <TranslatedText text={legend.title} />
                </blockquote>
                <p>
                  <TranslatedText text={legend.description} />
                </p>
              </figure>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  const panelClasses = [
    'info-panel',
    isOpen ? 'open' : '',
    sheetFull ? 'info-panel--sheet-full' : '',
  ].join(' ');

  const tags = (locationData?.tags || selectedLocation?.tags || []).slice(0, 3);

  return (
    <aside className={panelClasses} aria-hidden={!isOpen} aria-label={selectedLocation?.name}>
      <button
        className="sheet-handle"
        onClick={() => setSheetFull((v) => !v)}
        aria-label={sheetFull ? 'Collapse panel' : 'Expand panel'}
      />

      <div className="panel-scroll">
        {selectedLocation && (
          <header className="panel-header">
            <SiteCover location={selectedLocation} size="hero" showCredit>
              <span className="ui-kicker panel-kicker">{selectedLocation.category || 'Heritage site'}</span>
              <h2 className="location-title">{translatedName}</h2>
              {(locationData?.period || selectedLocation.period) && (
                <p className="info-sub">
                  {locationData?.period || selectedLocation.period}
                  {(locationData?.dynasty || selectedLocation.dynasty) &&
                    ` · ${locationData?.dynasty || selectedLocation.dynasty}`}
                </p>
              )}
            </SiteCover>
            <button className="close-button ui-icon-btn" onClick={handleClose} aria-label="Close">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>
        )}

        {selectedLocation?.description && (
          <p className="panel-standfirst">{selectedLocation.description}</p>
        )}

        {tags.length > 0 && (
          <div className="info-chips">
            {tags.map((tag) => (
              <span key={tag} className="ui-chip">{tag}</span>
            ))}
          </div>
        )}

        <nav className="panel-tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab}
              role="tab"
              className={`tab-button ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
              aria-selected={activeTab === tab}
            >
              {tabLabel(tab)}
            </button>
          ))}
        </nav>

        <div className="panel-content">{renderTabContent()}</div>
      </div>

      {locationData && (
        <footer className="panel-footer">
          <button
            className="explore-more-btn ui-btn ui-btn--primary"
            onClick={() => onExploreRoute?.(selectedLocation)}
          >
            Explore Route
          </button>
          <button
            className="ci-trigger-btn ui-btn ui-btn--secondary"
            onClick={() => onCulturalIntelligence?.()}
          >
            Ask Cultural AI
          </button>
        </footer>
      )}
    </aside>
  );
};

export default InfoPanel;
