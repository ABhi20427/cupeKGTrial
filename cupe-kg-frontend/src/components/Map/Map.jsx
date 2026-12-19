import React, { useEffect } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import LocationMarker from '../LocationMarker/LocationMarker';
import RouteVisualizer from '../RouteVisualizer/RouteVisualizer';
import { useMapContext } from '../../context/MapContext';
import './Map.css';

// Set India's coordinates and default zoom level
const INDIA_CENTER = [20.5937, 78.9629];
const DEFAULT_ZOOM = 5;

// AnimatedPane handles smooth transitions when changing map view
const AnimatedPane = () => {
  const map = useMap();
  const { selectedLocation, mapInstance, setMapInstance } = useMapContext();
  
  useEffect(() => {
    // Store map instance in context
    if (map && !mapInstance) {
      setMapInstance(map);
    }
  }, [map, mapInstance, setMapInstance]);
  
  useEffect(() => {
    if (selectedLocation) {
      map.flyTo(
        [selectedLocation.coordinates.lat, selectedLocation.coordinates.lng], 
        10, 
        { 
          animate: true, 
          duration: 1.5 
        }
      );
    }
  }, [selectedLocation, map]);

  return null;
};

const Map = () => {
  const {
    locations,
    selectedLocation,
    selectLocation,
    selectedRoute,
    resetMapView
  } = useMapContext();

  // The location InfoPanel is rendered once, in App.js.
  return (
    <div className="map-container">
      <MapContainer
        center={INDIA_CENTER}
        zoom={DEFAULT_ZOOM}
        className="map"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        
        {locations.map(location => (
          <LocationMarker
            key={location.id}
            location={location}
            isSelected={selectedLocation?.id === location.id}
            onClick={() => selectLocation(location)}
          />
        ))}
        
        {selectedRoute && <RouteVisualizer route={selectedRoute} />}
        <AnimatedPane />
      </MapContainer>

      <div className="map-controls">
        <button className="control-btn home-btn" onClick={resetMapView} aria-label="Show all of India" title="Show all of India">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Map;