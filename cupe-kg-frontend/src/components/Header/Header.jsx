// src/components/Header/Header.jsx

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher';
import './Header.css';

const Icon = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICONS = {
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm10 2-4.35-4.35',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
};

const Header = ({
  onSearch,
  onThemeToggle,
  theme,
  onToggleGraph,
  showGraph,
  onOpenRoutePreferences,
  onToggleNearbyPlaces,
  showNearbyPlaces,
  userLocation,
  onCulturalIntelligenceToggle,
  isSearching = false,
}) => {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [showContactPopup, setShowContactPopup] = useState(false);
  const [showAboutPopup, setShowAboutPopup] = useState(false);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) onSearch(searchTerm);
  };

  const openPopup = (setter) => {
    setter(true);
    setIsMenuOpen(false);
  };

  // Run a header action and close the phone menu.
  const act = (fn) => () => {
    setIsMenuOpen(false);
    fn?.();
  };

  useEffect(() => {
    const handleEscapeKey = (event) => {
      if (event.key !== 'Escape') return;
      setShowContactPopup(false);
      setShowAboutPopup(false);
      setIsMenuOpen(false);
    };
    document.addEventListener('keydown', handleEscapeKey);
    return () => document.removeEventListener('keydown', handleEscapeKey);
  }, []);

  const actions = (
    <>
      <button
        className={`btn-ghost ${showNearbyPlaces ? 'active' : ''}`}
        onClick={act(onToggleNearbyPlaces)}
        title={t('header.buttons.nearby')}
        disabled={!userLocation}
      >
        <span>Nearby</span>
      </button>
      <button
        className={`btn-ghost btn-graph ${showGraph ? 'active' : ''}`}
        onClick={act(onToggleGraph)}
        title="Knowledge Graph"
      >
        <span>Graph</span>
      </button>
      <button
        className="btn-ghost btn-ghost-alt"
        onClick={act(onCulturalIntelligenceToggle)}
        title={t('header.buttons.culturalAI')}
      >
        <span>Cultural AI</span>
      </button>
    </>
  );

  return (
    <>
      <header className={`top-nav ${isSearchOpen ? 'search-open' : ''}`}>
        <div className="nav-left">
          <a className="logo" href="/" aria-label="CuPe-KG home">
            CuPe<span className="logo-dot">·</span>KG
          </a>
          <span className="logo-subtitle">{t('header.subtitle')}</span>
        </div>

        <div className="nav-center">
          <form className="search-form" onSubmit={handleSearchSubmit} role="search">
            <span className="search-icon-lead"><Icon d={ICONS.search} size={16} /></span>
            <input
              type="text"
              className="search-input"
              placeholder={t('header.search.placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label={t('header.search.placeholder')}
            />
            <button
              type="submit"
              className={`search-button ${isSearching ? 'searching' : ''}`}
              disabled={isSearching}
              aria-label="Search"
            >
              {isSearching ? <span className="ui-spinner search-spinner" /> : <span>Search</span>}
            </button>
          </form>
        </div>

        <div className="nav-right">
          <button
            className="ui-icon-btn search-toggle"
            onClick={() => setIsSearchOpen((v) => !v)}
            aria-label={isSearchOpen ? 'Close search' : 'Open search'}
          >
            <Icon d={isSearchOpen ? ICONS.close : ICONS.search} />
          </button>

          <div className="nav-actions">{actions}</div>

          <button
            className="btn-primary"
            onClick={act(onOpenRoutePreferences)}
            title={t('header.buttons.createRoute')}
          >
            <Icon d={ICONS.plus} size={16} />
            <span>Create Route</span>
          </button>

          <div className="nav-divider" />

          <LanguageSwitcher />

          <button
            className="theme-toggle ui-icon-btn"
            onClick={onThemeToggle}
            aria-label={t('header.buttons.themeToggle', { mode: theme === 'light' ? 'dark' : 'light' })}
          >
            <Icon d={theme === 'light' ? ICONS.moon : ICONS.sun} />
          </button>

          <button
            className={`menu-toggle ui-icon-btn ${isMenuOpen ? 'open' : ''}`}
            onClick={() => setIsMenuOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={isMenuOpen}
          >
            <span className="menu-icon" />
          </button>
        </div>
      </header>

      <nav className={`nav-menu ${isMenuOpen ? 'open' : ''}`}>
        <div className="nav-links">
          <button onClick={() => { window.location.href = '/'; }} className="nav-link active">{t('header.nav.home')}</button>
          <button onClick={() => { window.location.href = '/explore'; }} className="nav-link">{t('header.nav.explore')}</button>
          <button onClick={() => { window.location.href = '/routes'; }} className="nav-link">{t('header.nav.routes')}</button>
          <button onClick={() => openPopup(setShowAboutPopup)} className="nav-link">{t('header.nav.about')}</button>
          <button onClick={() => openPopup(setShowContactPopup)} className="nav-link">{t('header.nav.contact')}</button>
        </div>
        <div className="nav-menu-actions">{actions}</div>
      </nav>
      {isMenuOpen && <div className="nav-backdrop" onClick={() => setIsMenuOpen(false)} />}

      {showContactPopup && (
        <div className="contact-popup-overlay" onClick={() => setShowContactPopup(false)}>
          <div className="contact-popup" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="contact-popup-header">
              <span className="ui-kicker">Contact</span>
              <h3>{t('header.contact.title')}</h3>
              <button className="close-popup-btn ui-icon-btn" onClick={() => setShowContactPopup(false)} aria-label="Close">
                <Icon d={ICONS.close} />
              </button>
            </div>
            <div className="contact-popup-content">
              <p>{t('header.contact.message')}</p>
            </div>
          </div>
        </div>
      )}

      {showAboutPopup && (
        <div className="contact-popup-overlay" onClick={() => setShowAboutPopup(false)}>
          <div className="contact-popup about-popup" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="contact-popup-header">
              <span className="ui-kicker">About</span>
              <h3>India's heritage, mapped and told</h3>
              <button className="close-popup-btn ui-icon-btn" onClick={() => setShowAboutPopup(false)} aria-label="Close">
                <Icon d={ICONS.close} />
              </button>
            </div>
            <div className="contact-popup-content">
              <p className="about-lede">
                CuPe-KG is a Cultural Perspective-based Knowledge Graph dedicated to promoting and
                preserving India's rich cultural heritage, making it easier for travellers and heritage
                enthusiasts to discover, explore and connect with India's historical treasures.
              </p>

              <h4>What makes it different</h4>
              <p>
                The platform uses BERT-based language models to understand and classify heritage sites
                by their characteristics — dynasties, architectural styles, religious significance and
                historical context — designed specifically for Indian cultural heritage.
              </p>

              <h4>What you can do</h4>
              <ul>
                <li><strong>Search</strong> sites by name, dynasty, category or significance</li>
                <li><strong>Knowledge Graph</strong> — discover connections through shared history and themes</li>
                <li><strong>Route planning</strong> — custom heritage tours tailored to your interests</li>
                <li><strong>Cultural Intelligence</strong> — historical context, cultural facts and legends</li>
                <li><strong>Nearby</strong> — heritage sites close to where you are</li>
              </ul>

              <h4>Technology</h4>
              <p>
                Built on a Neo4j graph database for relationship modelling, BERT models for cultural
                classification and interactive React visualisations. It adapts and extends the CuPe-KG
                framework, originally developed for Fujian Province, China, to the Indian context.
              </p>

              <h4>Coverage</h4>
              <p>
                Heritage sites across India spanning the Mughal Empire, Chola Dynasty, Vijayanagara
                Empire and more — from temple architecture and Buddhist heritage to colonial landmarks
                and UNESCO World Heritage Sites.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
