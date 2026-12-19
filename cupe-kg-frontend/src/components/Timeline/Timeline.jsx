import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useMapContext } from '../../context/MapContext';
import timelineApiService from '../../services/timelineApi';
import { useTranslatedText } from '../../utils/translationHelper';
import SiteCover from '../SiteCover/SiteCover';
import './Timeline.css';

// Helper component to translate text items
const TranslatedText = ({ text }) => {
  const { translatedText } = useTranslatedText(text || '');
  return <>{translatedText}</>;
};

const Timeline = ({ isVisible, onLocationSelect }) => {
  const { t } = useTranslation();
  const { locations, selectLocation, selectedLocation } = useMapContext();
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [timelinePeriods, setTimelinePeriods] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dataSource, setDataSource] = useState('none');

  // Fetch timeline data from backend API
  const fetchTimelineFromAPI = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Fetch timeline data
      const data = await timelineApiService.fetchTimelinePeriods();
      
      if (data.periods && data.periods.length > 0) {
        setTimelinePeriods(data.periods);
        setDataSource('backend');
      } else {
        throw new Error('No timeline periods received from API');
      }
      
    } catch (error) {
      console.warn('Timeline API unavailable, building from loaded sites:', error.message);
      setError(error.message);
      
      // Fallback to frontend processing
      if (locations && locations.length > 0) {
        const periods = processLocationsIntoTimeline(locations);
        setTimelinePeriods(periods);
        setDataSource('frontend-fallback');
      } else {
        setDataSource('no-data');
      }
    } finally {
      setIsLoading(false);
    }
  }, [locations]);

  // Process locations into timeline periods (fallback method)
  const processLocationsIntoTimeline = useCallback((locations) => {
    if (!locations || !Array.isArray(locations)) {
      console.warn('Timeline: Invalid locations data for processing');
      return [];
    }

    const periodMap = new Map();
    
    locations.forEach(location => {
      if (!location || !location.period) return;
      
      try {
        // Extract period information
        const periodInfo = extractPeriodInfo(location.period);
        
        periodInfo.forEach(period => {
          const key = period.label;
          if (!periodMap.has(key)) {
            periodMap.set(key, {
              ...period,
              locations: []
            });
          }
          periodMap.get(key).locations.push(location);
        });
      } catch (err) {
        console.warn(`Timeline: Error processing location ${location.name}:`, err);
      }
    });
    
    // Convert to array and sort by start year
    const periodsArray = Array.from(periodMap.values());
    periodsArray.sort((a, b) => a.startYear - b.startYear);
    
    return periodsArray;
  }, []);

  const extractPeriodInfo = (periodString) => {
    const periods = [];
    
    if (!periodString || typeof periodString !== 'string') {
      return periods;
    }
    
    // Handle different period formats with more robust patterns
    const patterns = [
      // "1336 CE - 1646 CE"
      {
        regex: /(\d{1,4})\s*CE\s*-\s*(\d{1,4})\s*CE/i,
        handler: (match) => ({
          startYear: parseInt(match[1]),
          endYear: parseInt(match[2]),
          label: `${match[1]} CE - ${match[2]} CE`,
          era: 'CE'
        })
      },
      // "13th century CE"
      {
        regex: /(\d{1,2})(?:st|nd|rd|th)\s*century\s*CE/i,
        handler: (match) => {
          const century = parseInt(match[1]);
          const startYear = (century - 1) * 100 + 1;
          const endYear = century * 100;
          return {
            startYear,
            endYear,
            label: `${century}${getOrdinalSuffix(century)} Century CE`,
            era: 'CE'
          };
        }
      },
      // "950 CE - 1050 CE" (range without second CE)
      {
        regex: /(\d{1,4})\s*-\s*(\d{1,4})\s*CE/i,
        handler: (match) => ({
          startYear: parseInt(match[1]),
          endYear: parseInt(match[2]),
          label: `${match[1]} - ${match[2]} CE`,
          era: 'CE'
        })
      },
      // Single year "1632 CE"
      {
        regex: /(\d{1,4})\s*CE/i,
        handler: (match) => ({
          startYear: parseInt(match[1]),
          endYear: parseInt(match[1]) + 50, // Approximate 50-year span
          label: `${match[1]} CE`,
          era: 'CE'
        })
      },
      // "2nd century BCE" (also matches "3rd century BCE (with later additions)")
      {
        regex: /(\d{1,2})(?:st|nd|rd|th)\s*century\s*BCE/i,
        handler: (match) => {
          const century = parseInt(match[1]);
          return {
            startYear: -(century * 100),
            endYear: -((century - 1) * 100 + 1),
            label: `${century}${getOrdinalSuffix(century)} Century BCE`,
            era: 'BCE'
          };
        }
      }
    ];
    
    for (const pattern of patterns) {
      const match = periodString.match(pattern.regex);
      if (match) {
        try {
          periods.push(pattern.handler(match));
          break;
        } catch (err) {
          console.warn(`Error parsing period "${periodString}":`, err);
          continue;
        }
      }
    }
    
    // Fallback: create a general period
    if (periods.length === 0) {
      periods.push({
        startYear: 1000, // Default
        endYear: 2000,
        label: periodString.trim(),
        era: 'Unknown'
      });
    }
    
    return periods;
  };

  // Helper function for ordinal suffixes
  const getOrdinalSuffix = (num) => {
    const remainder = num % 10;
    const hundredRemainder = num % 100;
    
    if (hundredRemainder >= 11 && hundredRemainder <= 13) {
      return 'th';
    }
    
    switch (remainder) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  };

  // Main effect: Load timeline data when component becomes visible
  useEffect(() => {
    if (isVisible && timelinePeriods.length === 0) {
      fetchTimelineFromAPI();
    }
  }, [isVisible, fetchTimelineFromAPI, timelinePeriods.length]);

  // Fallback effect: Use local data if API fails and locations are available
  useEffect(() => {
    if (locations && locations.length > 0 && timelinePeriods.length === 0 && !isLoading && dataSource === 'no-data') {
      const periods = processLocationsIntoTimeline(locations);
      if (periods.length > 0) {
        setTimelinePeriods(periods);
        setDataSource('frontend');
      }
    }
  }, [locations, timelinePeriods.length, isLoading, dataSource, processLocationsIntoTimeline]);

  const handlePeriodClick = (period) => {
    if (selectedPeriod?.label === period.label) {
      setSelectedPeriod(null);
      // Reset to modern view
      if (onLocationSelect) {
        onLocationSelect(null, 'modern');
      }
    } else {
      setSelectedPeriod(period);
      // Trigger historical visualization mode
      if (onLocationSelect) {
        onLocationSelect(period.locations[0] || null, 'historical', {
          period: period,
          era: period.era,
          timeframe: period.label
        });
      }
    }
  };

  const handleLocationClick = (location) => {
    selectLocation(location);
    if (onLocationSelect) {
      // Pass historical context when clicking from timeline
      onLocationSelect(location, 'historical', {
        period: selectedPeriod,
        era: selectedPeriod?.era,
        timeframe: selectedPeriod?.label,
        dynasty: location.dynasty
      });
    }
  };

  const toggleExpanded = () => {
    setIsExpanded(!isExpanded);
  };

  // Retry loading from API
  const retryApiLoad = () => {
    setError(null);
    setTimelinePeriods([]);
    setDataSource('none');
    fetchTimelineFromAPI();
  };

  if (!isVisible) return null;

  const eraClass = (era) => (era === 'BCE' ? 'bce' : era === 'CE' ? 'ce' : 'unknown');

  return (
    <section className={`timeline-container ${isExpanded ? 'expanded' : 'collapsed'}`} aria-label="Historical timeline">
      <button
        type="button"
        className="timeline-header"
        onClick={toggleExpanded}
        aria-expanded={isExpanded}
      >
        <span className="timeline-heading">
          <span className="ui-kicker">{t('timeline.kicker', 'Through the ages')}</span>
          <h3>{t('timeline.title', 'Historical Timeline')}</h3>
        </span>
        {timelinePeriods.length > 0 && (
          <span className="timeline-count">{timelinePeriods.length}</span>
        )}
        <svg className="expand-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isExpanded && (
        <div className="timeline-content">
          {isLoading && (
            <div className="timeline-loading">
              <span className="ui-spinner" />
              <p>{t('timeline.loading', 'Loading timeline…')}</p>
            </div>
          )}

          {error && !isLoading && timelinePeriods.length === 0 && (
            <div className="timeline-error">
              <p>{t('timeline.error', 'The timeline could not be loaded.')}</p>
              <button onClick={retryApiLoad} className="retry-button ui-btn ui-btn--secondary">
                {t('timeline.retry', 'Try again')}
              </button>
            </div>
          )}

          {!isLoading && timelinePeriods.length > 0 && (
            <ol className="timeline-periods">
              {timelinePeriods.map((period, index) => {
                const active = selectedPeriod?.label === period.label;
                const count = period.locations?.length || 0;
                return (
                  <li
                    key={`${period.label}-${index}`}
                    className={`timeline-period timeline-period--${eraClass(period.era)} ${active ? 'active' : ''}`}
                    onClick={() => handlePeriodClick(period)}
                  >
                    <span className="period-marker" aria-hidden="true" />
                    <div className="period-info">
                      <div className="period-label">{period.label}</div>
                      <div className="period-meta">
                        {count} {count === 1 ? 'site' : 'sites'}
                      </div>
                    </div>

                    {active && period.locations && (
                      <ul className="period-locations">
                        {period.locations.map((location, locIndex) => (
                          <li
                            key={location.id || `${location.name}-${locIndex}`}
                            className={`location-item ${selectedLocation?.id === location.id ? 'selected' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLocationClick(location);
                            }}
                          >
                            <SiteCover location={location} size="thumb" className="timeline-thumb" />
                            <div className="location-info">
                              <div className="location-name"><TranslatedText text={location.name} /></div>
                              {location.dynasty && (
                                <div className="location-dynasty"><TranslatedText text={location.dynasty} /></div>
                              )}
                            </div>
                            <span
                              className={`category-dot category-dot--${location.category || 'default'}`}
                              title={location.category}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {!isLoading && timelinePeriods.length === 0 && !error && (
            <div className="timeline-empty">
              <p>No timeline data yet.</p>
              <button onClick={retryApiLoad} className="retry-button ui-btn ui-btn--secondary">Try again</button>
            </div>
          )}

          {timelinePeriods.length > 0 && (
            <div className="timeline-legend">
              <span className="legend-item"><span className="legend-dot legend-dot--bce" />BCE</span>
              <span className="legend-item"><span className="legend-dot legend-dot--ce" />CE</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default Timeline;
