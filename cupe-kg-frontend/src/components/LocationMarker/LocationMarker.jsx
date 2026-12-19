// components/LocationMarker/LocationMarker.jsx
import React, { useMemo } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import './LocationMarker.css';

const CATEGORIES = ['religious', 'historical', 'cultural', 'natural', 'educational'];

const LocationMarker = ({ location, isSelected, onClick }) => {
  const category = CATEGORIES.includes(location.category) ? location.category : 'default';

  const icon = useMemo(() => {
    const size = isSelected ? 26 : 20;
    return L.divIcon({
      className: 'site-pin-icon',
      html: `<div class="site-pin site-pin--${category}${isSelected ? ' is-selected' : ''}"></div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
  }, [category, isSelected]);

  return (
    <Marker
      position={[location.coordinates.lat, location.coordinates.lng]}
      icon={icon}
      eventHandlers={{ click: () => onClick(location) }}
      zIndexOffset={isSelected ? 1000 : 0}
    >
      <Tooltip direction="top" offset={[0, -10]} opacity={1} className="location-tooltip">
        <span className="location-name">{location.name}</span>
      </Tooltip>
    </Marker>
  );
};

export default LocationMarker;
