import React, { useState, useEffect, useCallback } from 'react';
import SiteCover from '../SiteCover/SiteCover';
import './NearbyPlaces.css';

const AVAILABLE_INTERESTS = [
  'historical', 'religious', 'architectural', 'cultural',
  'archaeological', 'royal_heritage', 'ancient_temples',
  'forts_palaces', 'unesco_sites',
];

const label = (s) => s.replace(/_/g, ' ');

const NearbyPlaces = ({ currentLocation, userInterests, onLocationSelect, isVisible, onClose }) => {
  const [nearbyPlaces, setNearbyPlaces] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [radius, setRadius] = useState(50);
  const [selectedInterests, setSelectedInterests] = useState(userInterests || []);

  const fetchNearbyPlaces = useCallback(async () => {
    if (!currentLocation) return;
    setIsLoading(true);
    try {
      const interestsParam = selectedInterests.length ? `&interests=${selectedInterests.join(',')}` : '';
      const response = await fetch(
        `/api/nearby-places?lat=${currentLocation.lat}&lng=${currentLocation.lng}&radius=${radius}${interestsParam}`
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setNearbyPlaces(data.nearby_places || []);
    } catch (error) {
      console.error('Error fetching nearby places:', error);
      setNearbyPlaces([]);
    } finally {
      setIsLoading(false);
    }
  }, [currentLocation, radius, selectedInterests]);

  useEffect(() => {
    if (isVisible) fetchNearbyPlaces();
  }, [isVisible, fetchNearbyPlaces]);

  const toggleInterest = (interest) => {
    setSelectedInterests(prev =>
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  if (!isVisible) return null;

  return (
    <aside className="nearby-places-panel" aria-label="Nearby places">
      <header className="nearby-header">
        <div>
          <span className="ui-kicker">Around you</span>
          <h3>Nearby heritage</h3>
          <p className="nearby-coords">
            {currentLocation
              ? `${currentLocation.lat.toFixed(3)}, ${currentLocation.lng.toFixed(3)}`
              : 'Location not shared'}
          </p>
        </div>
        {onClose && (
          <button className="ui-icon-btn nearby-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </header>

      <div className="nearby-filters">
        <label className="nearby-radius">
          <span className="nearby-filter-label">Within <strong>{radius} km</strong></span>
          <input
            type="range"
            min="10"
            max="200"
            step="10"
            value={radius}
            onChange={(e) => setRadius(parseInt(e.target.value, 10))}
          />
        </label>

        <div className="nearby-interests">
          {AVAILABLE_INTERESTS.map(interest => (
            <button
              key={interest}
              type="button"
              className={`nearby-chip ${selectedInterests.includes(interest) ? 'selected' : ''}`}
              aria-pressed={selectedInterests.includes(interest)}
              onClick={() => toggleInterest(interest)}
            >
              {label(interest)}
            </button>
          ))}
        </div>
      </div>

      <div className="places-list">
        {isLoading && (
          <div className="nearby-state">
            <span className="ui-spinner" />
            <p>Looking around…</p>
          </div>
        )}

        {!isLoading && !currentLocation && (
          <div className="nearby-state">
            <p>Allow location access to see heritage sites near you.</p>
          </div>
        )}

        {!isLoading && currentLocation && nearbyPlaces.length === 0 && (
          <div className="nearby-state">
            <p>No sites within {radius} km. Try a wider radius or fewer interests.</p>
          </div>
        )}

        {!isLoading && nearbyPlaces.map(place => (
          <button
            key={place.location.id || place.location.name}
            type="button"
            className="place-card"
            onClick={() => onLocationSelect(place.location)}
          >
            <SiteCover location={place.location} size="thumb" />
            <span className="place-text">
              <span className="place-name">{place.location.name}</span>
              <span className="place-meta">
                <span className="place-distance">{place.distance_km} km</span>
                {place.location.period && <span> · {place.location.period}</span>}
              </span>
              {place.location.category && (
                <span className={`ui-chip place-category place-category--${place.location.category}`}>
                  {place.location.category}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>

      {nearbyPlaces.length > 0 && !isLoading && (
        <footer className="nearby-footer">
          {nearbyPlaces.length} {nearbyPlaces.length === 1 ? 'site' : 'sites'} within {radius} km
        </footer>
      )}
    </aside>
  );
};

export default NearbyPlaces;
