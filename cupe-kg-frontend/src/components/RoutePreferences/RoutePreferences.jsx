// src/components/RoutePreferences/RoutePreferences.jsx

import React, { useState, useEffect } from 'react';
import './RoutePreferences.css';
import { addDays, toDateInput } from '../../utils/tripPlan';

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
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isVisible) {
      fetchSuggestions();
      getUserLocation();
    }
  }, [isVisible]);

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
          available_interests: ['historical', 'religious', 'architectural', 'cultural'],
          available_periods: ['Ancient', 'Medieval', 'Mughal', 'Colonial', 'Modern'],
          available_dynasties: ['Mughal Empire', 'Vijayanagara Empire', 'Mauryan Empire', 'Gupta Empire'],
          available_categories: ['historical', 'religious', 'cultural']
        });
      }
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      // Fallback data
      setSuggestions({
        available_interests: ['historical', 'religious', 'architectural', 'cultural'],
        available_periods: ['Ancient', 'Medieval', 'Mughal', 'Colonial', 'Modern'],
        available_dynasties: ['Mughal Empire', 'Vijayanagara Empire', 'Mauryan Empire', 'Gupta Empire'],
        available_categories: ['historical', 'religious', 'cultural']
      });
    }
  };

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setCurrentLocation(location);
          setPreferences(prev => ({
            ...prev,
            start_location: location
          }));
        },
        (error) => {
          console.log('Geolocation error:', error);
        }
      );
    }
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

const handleSubmit = async () => {
  if (preferences.interests.length === 0) {
    alert('Please select at least one interest!');
    return;
  }

  setIsLoading(true);
  try {
    const { UltraAccurateRoutePlanner } = await import('../../utils/enhancedRoutePlanner');
    
    const locations = window.allLocations || [];
    const routes = window.allRoutes || [];
    
    if (locations.length === 0) {
      console.warn('No locations available, falling back to default data');
      throw new Error('Location data is not available. Please try again in a few moments.');
    }
    
    console.log('Creating culturally intelligent route with:', {
      preferences,
      locationsCount: locations.length,
      routesCount: routes.length
    });
    
    // Enhanced route planning with cultural intelligence
    const planner = new UltraAccurateRoutePlanner(locations, routes);
    
    // Transform preferences for the ultra-accurate planner
    const enhancedPreferences = {
      ...preferences,
      max_travel_days: preferences.max_travel_days,
      budget_category: preferences.budget_range,
      transport_modes: [preferences.transport_mode],
      cultural_priorities: {
        activities: preferences.cultural_activities,
        periods: preferences.preferred_periods,
        dynasties: preferences.preferred_dynasties
      },
      crowd_level: preferences.crowd_preference,
      accommodation_type: preferences.accommodation_type,
      physical_difficulty: preferences.physical_difficulty_preference,
      accessibility_needs: preferences.accessibility_required
    };
    
    // Generate culturally intelligent route
    const route = planner.createUltraAccurateRoute(enhancedPreferences);
    
    console.log('Culturally intelligent route created:', route);
    
    if (route && route.locations && route.locations.length > 0) {
      // Success - route created with cultural intelligence
      if (route.culturalThemes) {
        console.log('Cultural themes identified:', route.culturalThemes);
      }
      if (route.optimizationMetrics) {
        console.log('Route optimization metrics:', route.optimizationMetrics);
      }
      onCreateRoute(route);
      onClose();
    } else {
      throw new Error('Could not create a suitable route with the given cultural preferences');
    }
    
  } catch (error) {
    console.error('Error creating culturally intelligent route:', error);
    alert('Could not create route with these preferences. Please try adjusting your cultural or travel preferences.');
  } finally {
    setIsLoading(false);
  }
};

  const interestDisplayNames = {
    'historical': 'Historical Sites',
    'religious': 'Religious Places',
    'architectural': 'Architecture',
    'cultural': 'Cultural Heritage',
    'archaeological': 'Archaeological Sites',
    'royal_heritage': 'Royal Heritage',
    'ancient_temples': 'Ancient Temples',
    'forts_palaces': 'Forts & Palaces',
    'unesco_sites': 'UNESCO Sites'
  };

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
                onChange={(e) => handleInputChange('max_travel_days', parseInt(e.target.value))}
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
            <h3>History</h3>
            <div className="two-column">
              <div className="input-group">
                <label>Periods</label>
                <div className="multi-select">
                  {suggestions.available_periods && suggestions.available_periods.length > 0 ? (
                    suggestions.available_periods.slice(0, 8).map(period => (
                      <button
                        key={period}
                        type="button"
                        className={`chip-btn ${preferences.preferred_periods.includes(period) ? 'selected' : ''}`}
                        aria-pressed={preferences.preferred_periods.includes(period)}
                        onClick={() => handleMultiSelectToggle('preferred_periods', period)}
                      >
                        {period}
                      </button>
                    ))
                  ) : (
                    <div className="no-data">No historical periods available</div>
                  )}
                </div>
              </div>
              <div className="input-group">
                <label>Dynasties</label>
                <div className="multi-select">
                  {suggestions.available_dynasties && suggestions.available_dynasties.length > 0 ? (
                    suggestions.available_dynasties.slice(0, 8).map(dynasty => (
                      <button
                        key={dynasty}
                        type="button"
                        className={`chip-btn ${preferences.preferred_dynasties.includes(dynasty) ? 'selected' : ''}`}
                        aria-pressed={preferences.preferred_dynasties.includes(dynasty)}
                        onClick={() => handleMultiSelectToggle('preferred_dynasties', dynasty)}
                      >
                        {dynasty}
                      </button>
                    ))
                  ) : (
                    <div className="no-data">No dynasties available</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Distance & Location */}
          <div className="preference-section">
            <h3>Distance</h3>
            <div className="input-group">
              <label>Maximum distance from start (km)</label>
              <input
                type="number"
                min="50"
                max="2000"
                step="50"
                value={preferences.max_distance_km}
                onChange={(e) => handleInputChange('max_distance_km', parseInt(e.target.value))}
              />
            </div>
            {currentLocation && (
              <div className="location-info">
                <p>Starting from your current location</p>
                <small>Lat: {currentLocation.lat.toFixed(4)}, Lng: {currentLocation.lng.toFixed(4)}</small>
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
