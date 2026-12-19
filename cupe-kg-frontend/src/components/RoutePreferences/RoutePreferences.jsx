// src/components/RoutePreferences/RoutePreferences.jsx

import React, { useState, useEffect, useMemo } from 'react';
import './RoutePreferences.css';
import { addDays, toDateInput, coordsOf } from '../../utils/tripPlan';
import {
  UltraAccurateRoutePlanner, INTEREST_LABELS, eraOptions, dynastyOptions,
} from '../../utils/enhancedRoutePlanner';
import { useMapContext } from '../../context/MapContext';

const FALLBACK_INTERESTS = Object.keys(INTEREST_LABELS);

const RoutePreferences = ({ onCreateRoute, onClose, isVisible }) => {
  const [preferences, setPreferences] = useState({
    interests: [],
    max_travel_days: 7,
    start_date: toDateInput(addDays(new Date(), 14)),
    budget_range: 'medium',
    transport_mode: 'car',
    start_location: null,
    preferred_regions: [],
    max_distance_km: 500,
    preferred_periods: [],
    preferred_dynasties: [],
    crowd_preference: 'medium',
    accommodation_type: 'medium',
    cultural_activities: [],
    accessibility_required: false,
    physical_difficulty_preference: 'medium'
  });

  const [suggestions, setSuggestions] = useState({
    available_interests: [],
    available_periods: [],
    available_dynasties: [],
    available_categories: []
  });
  const [startFrom, setStartFrom] = useState('anywhere'); // 'anywhere' | 'here' | a site id
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const mapContext = useMapContext();
  const sites = useMemo(
    () => (mapContext?.locations?.length ? mapContext.locations : window.allLocations || []),
    [mapContext?.locations]
  );
  const eras = useMemo(() => eraOptions(sites), [sites]);
  const dynasties = useMemo(() => dynastyOptions(sites), [sites]);
  const startSites = useMemo(() => [...sites].sort((a, b) => a.name.localeCompare(b.name)), [sites]);

  useEffect(() => {
    if (isVisible) {
      fetchSuggestions();
      setError('');
    }
  }, [isVisible]);

  // Work out the start point whenever the choice changes.
  useEffect(() => {
    let start = null;
    if (startFrom === 'here') start = currentLocation;
    else if (startFrom !== 'anywhere') start = coordsOf(sites.find((s) => s.id === startFrom));
    setPreferences((prev) => ({ ...prev, start_location: start || null }));
  }, [startFrom, currentLocation, sites]);

  const fetchSuggestions = async () => {
    try {
      const response = await fetch('/api/preference-suggestions');
      if (response.ok) {
        const data = await response.json();
        setSuggestions(data);
      } else {
        console.error('Failed to fetch suggestions');
        // Fallback data
        setSuggestions({
          available_interests: FALLBACK_INTERESTS,
          available_periods: ['Ancient', 'Medieval', 'Mughal', 'Colonial', 'Modern'],
          available_dynasties: ['Mughal Empire', 'Vijayanagara Empire', 'Mauryan Empire', 'Gupta Empire'],
          available_categories: ['historical', 'religious', 'cultural']
        });
      }
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      // Fallback data
      setSuggestions({
        available_interests: FALLBACK_INTERESTS,
        available_periods: ['Ancient', 'Medieval', 'Mughal', 'Colonial', 'Modern'],
        available_dynasties: ['Mughal Empire', 'Vijayanagara Empire', 'Mauryan Empire', 'Gupta Empire'],
        available_categories: ['historical', 'religious', 'cultural']
      });
    }
  };

  // Only ask for the device's position when someone chooses to start from it.
  const requestMyLocation = () => {
    setStartFrom('here');
    if (!navigator.geolocation) {
      setStartFrom('anywhere');
      setError('This browser cannot share your location. Pick a starting site instead.');
      return;
    }
    if (currentLocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCurrentLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setStartFrom('anywhere');
        setError('Could not get your location. Pick a starting site, or start anywhere.');
      },
      { timeout: 10000 }
    );
  };

  const handleStartChange = (value) => {
    setError('');
    if (value === 'here') requestMyLocation();
    else setStartFrom(value);
  };

  const handleInterestToggle = (interest) => {
    setPreferences(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleMultiSelectToggle = (field, value) => {
    setPreferences(prev => {
      const currentArray = prev[field] || [];
      const newArray = currentArray.includes(value)
        ? currentArray.filter(item => item !== value)
        : [...currentArray, value];

      return {
        ...prev,
        [field]: newArray
      };
    });
  };

  const handleInputChange = (field, value) => {
    setPreferences(prev => ({
      ...prev,
      [field]: value
    }));
  };

const handleSubmit = () => {
    if (preferences.interests.length === 0) {
      setError('Choose at least one interest.');
      return;
    }
    if (startFrom === 'here' && !preferences.start_location) {
      setError('Still finding your location. Try again in a moment, or pick a starting site.');
      return;
    }
    if (!sites.length) {
      setError('The heritage sites are still loading. Try again in a moment.');
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      const planner = new UltraAccurateRoutePlanner(sites, window.allRoutes || []);
      const route = planner.createUltraAccurateRoute({
        ...preferences,
        max_travel_days: Number(preferences.max_travel_days) || 7,
        max_distance_km: preferences.start_location ? Number(preferences.max_distance_km) || null : null,
      });
      onCreateRoute(route);
      onClose();
    } catch (err) {
      console.error('Error creating route:', err);
      setError(err.message || 'Could not create a route with these preferences. Try changing them.');
    } finally {
      setIsLoading(false);
    }
  };

  const interestDisplayNames = INTEREST_LABELS;

  if (!isVisible) return null;

  return (
    <div className="route-preferences-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="route-preferences-modal" role="dialog" aria-modal="true">
        <div className="preferences-header">
          <div>
            <span className="ui-kicker">Plan a journey</span>
            <h2>Create your route</h2>
          </div>
          <button className="close-btn ui-icon-btn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="preferences-content">
          {/* Interests Section */}
          <div className="preference-section">
            <h3>What interests you? <span className="required">Choose at least one</span></h3>
            <div className="interests-grid">
              {suggestions.available_interests?.map(interest => (
                <button
                  key={interest}
                  type="button"
                  className={`interest-btn ${preferences.interests.includes(interest) ? 'selected' : ''}`}
                  aria-pressed={preferences.interests.includes(interest)}
                  onClick={() => handleInterestToggle(interest)}
                >
                  {interestDisplayNames[interest] || interest}
                </button>
              ))}
            </div>
          </div>

          {/* Travel Duration */}
          <div className="preference-section">
            <h3>Travel Duration</h3>
            <div className="input-group">
              <label>Maximum travel days</label>
              <input
                type="number"
                min="1"
                max="30"
                value={preferences.max_travel_days}
                onChange={(e) => handleInputChange('max_travel_days', Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 1)))}
              />
            </div>
            <div className="input-group">
              <label htmlFor="trip-start-date">Start date</label>
              <input
                id="trip-start-date"
                type="date"
                min={toDateInput(new Date())}
                value={preferences.start_date}
                onChange={(e) => handleInputChange('start_date', e.target.value)}
              />
            </div>
          </div>

          {/* Budget & Transport */}
          <div className="preference-section">
            <div className="two-column">
              <div className="input-group">
                <label>Budget</label>
                <select
                  value={preferences.budget_range}
                  onChange={(e) => handleInputChange('budget_range', e.target.value)}
                >
                  <option value="low">Budget-friendly</option>
                  <option value="medium">Moderate</option>
                  <option value="high">Luxury</option>
                </select>
              </div>
              <div className="input-group">
                <label>Transport</label>
                <select
                  value={preferences.transport_mode}
                  onChange={(e) => handleInputChange('transport_mode', e.target.value)}
                >
                  <option value="car">Car</option>
                  <option value="train">Train</option>
                  <option value="bus">Bus</option>
                  <option value="flight">Flight</option>
                  <option value="mixed">Mixed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Historical preferences */}
          <div className="preference-section">
            <h3>History <span className="optional">Optional</span></h3>
            <div className="input-group">
              <label>Eras</label>
              <div className="multi-select">
                {eras.length ? eras.map((era) => (
                  <button
                    key={era.id}
                    type="button"
                    className={`chip-btn ${preferences.preferred_periods.includes(era.id) ? 'selected' : ''}`}
                    aria-pressed={preferences.preferred_periods.includes(era.id)}
                    onClick={() => handleMultiSelectToggle('preferred_periods', era.id)}
                  >
                    {era.label} <span className="chip-note">{era.note}</span>
                  </button>
                )) : <div className="no-data">Eras appear once the sites have loaded</div>}
              </div>
            </div>
            <div className="input-group">
              <label>Dynasties</label>
              <div className="multi-select">
                {dynasties.length ? dynasties.map((dynasty) => (
                  <button
                    key={dynasty}
                    type="button"
                    className={`chip-btn ${preferences.preferred_dynasties.includes(dynasty) ? 'selected' : ''}`}
                    aria-pressed={preferences.preferred_dynasties.includes(dynasty)}
                    onClick={() => handleMultiSelectToggle('preferred_dynasties', dynasty)}
                  >
                    {dynasty}
                  </button>
                )) : <div className="no-data">Dynasties appear once the sites have loaded</div>}
              </div>
            </div>
          </div>

          {/* Start & distance */}
          <div className="preference-section">
            <h3>Starting point</h3>
            <div className="two-column">
              <div className="input-group">
                <label htmlFor="trip-start-from">Start from</label>
                <select id="trip-start-from" value={startFrom} onChange={(e) => handleStartChange(e.target.value)}>
                  <option value="anywhere">Anywhere: pick the best area</option>
                  <option value="here">My current location</option>
                  <optgroup label="A heritage site">
                    {startSites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </optgroup>
                </select>
              </div>
              {startFrom !== 'anywhere' && (
                <div className="input-group">
                  <label htmlFor="trip-max-distance">Stay within (km of start)</label>
                  <input
                    id="trip-max-distance"
                    type="number"
                    min="50"
                    max="3000"
                    step="50"
                    value={preferences.max_distance_km}
                    onChange={(e) => handleInputChange('max_distance_km', parseInt(e.target.value, 10) || 500)}
                  />
                </div>
              )}
            </div>
            {startFrom === 'here' && (
              <div className="location-info">
                {locating && <p>Finding your location…</p>}
                {currentLocation && (
                  <>
                    <p>Starting from your current location</p>
                    <small>Lat: {currentLocation.lat.toFixed(4)}, Lng: {currentLocation.lng.toFixed(4)}</small>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Experience Preferences */}
          <div className="preference-section">
            <h3>Experience</h3>
            <div className="three-column">
              <div className="input-group">
                <label>Crowds</label>
                <select
                  value={preferences.crowd_preference}
                  onChange={(e) => handleInputChange('crowd_preference', e.target.value)}
                >
                  <option value="low">Peaceful</option>
                  <option value="medium">Moderate</option>
                  <option value="high">Bustling</option>
                </select>
              </div>
              <div className="input-group">
                <label>Stay</label>
                <select
                  value={preferences.accommodation_type}
                  onChange={(e) => handleInputChange('accommodation_type', e.target.value)}
                >
                  <option value="budget">Budget</option>
                  <option value="medium">Comfortable</option>
                  <option value="luxury">Luxury</option>
                </select>
              </div>
              <div className="input-group">
                <label>Physical effort</label>
                <select
                  value={preferences.physical_difficulty_preference}
                  onChange={(e) => handleInputChange('physical_difficulty_preference', e.target.value)}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Moderate</option>
                  <option value="difficult">Challenging</option>
                </select>
              </div>
            </div>
          </div>

          {/* Accessibility */}
          <div className="preference-section">
            <div className="input-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={preferences.accessibility_required}
                  onChange={(e) => handleInputChange('accessibility_required', e.target.checked)}
                />
                Accessibility features required
              </label>
            </div>
          </div>

          {/* Cultural Activities */}
          <div className="preference-section">
            <h3>Activities <span className="optional">Optional</span></h3>
            <div className="activities-grid">
              {['festivals', 'local_food', 'crafts', 'music', 'dance', 'markets'].map(activity => (
                <button
                  key={activity}
                  type="button"
                  className={`activity-btn ${preferences.cultural_activities.includes(activity) ? 'selected' : ''}`}
                  aria-pressed={preferences.cultural_activities.includes(activity)}
                  onClick={() => handleMultiSelectToggle('cultural_activities', activity)}
                >
                  {activity.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

        </div>

        <div className="preferences-footer">
          {error && <p className="preferences-error" role="alert">{error}</p>}
          <button className="cancel-btn" onClick={onClose}>Cancel</button>
          <button 
            className="create-route-btn" 
            onClick={handleSubmit}
            disabled={isLoading || preferences.interests.length === 0}
          >
            {isLoading ? 'Creating route…' : 'Create my route'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoutePreferences;
