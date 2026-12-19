import React, { useEffect, useState } from 'react';
import { useImageCredit } from '../../utils/imageCredits';
import './SiteCover.css';

const CATEGORIES = ['religious', 'historical', 'cultural', 'natural', 'educational'];

const defaultSources = (id, size) =>
  size === 'hero'
    ? [`/assets/images/${id}.jpg`]
    : [`/assets/images/thumbs/${id}.jpg`, `/assets/images/${id}.jpg`];

/**
 * A heritage site's photo, or a typographic "book cover" when the photo is
 * missing, fails to load, or is a placeholder file.
 *
 * size: 'hero' | 'card' | 'thumb'
 * src:  one URL or a list of URLs tried in order (defaults to the site's own photo)
 * creditId: credits.json key to credit when the first `src` loads (custom sources only)
 */
const SiteCover = ({ location, src, creditId, size = 'hero', showCredit = false, className = '', children }) => {
  const id = location?.id || location?.name?.toLowerCase().replace(/\s+/g, '-') || '';
  const sources = src ? [].concat(src) : id ? defaultSources(id, size) : [];
  const sourcesKey = sources.join('|');
  const [index, setIndex] = useState(0);
  const credit = useImageCredit(showCredit ? (src ? creditId : id) : null);

  useEffect(() => {
    setIndex(0);
  }, [sourcesKey]);

  const imageSrc = sources[index];
  const failed = !imageSrc;
  const tryNext = () => setIndex(i => i + 1);

  const category = CATEGORIES.includes(location?.category) ? location.category : 'default';
  const classes = [
    'site-cover',
    `site-cover--${size}`,
    failed ? 'site-cover--typographic' : 'site-cover--photo',
    `site-cover--cat-${category}`,
    className,
  ].join(' ');

  return (
    <div className={classes}>
      {failed ? (
        <div className="site-cover__type" aria-hidden={size !== 'hero'}>
          {size !== 'thumb' && <span className="site-cover__type-name">{location?.name}</span>}
          {size === 'hero' && location?.period && (
            <span className="site-cover__type-period">{location.period}</span>
          )}
          {size === 'thumb' && (
            <span className="site-cover__type-initial">{location?.name?.charAt(0)}</span>
          )}
        </div>
      ) : (
        <img
          className="site-cover__img"
          src={imageSrc}
          alt={location?.name || ''}
          loading={size === 'hero' ? 'eager' : 'lazy'}
          onError={tryNext}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth < 50) tryNext();
          }}
        />
      )}

      {children && <div className="site-cover__overlay">{children}</div>}

      {credit && !failed && (!src || index === 0) && (
        <a
          className="site-cover__credit"
          href={credit.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${credit.author} · ${credit.license}`}
        >
          {credit.year ? `${credit.year} · ` : 'Photo: '}{credit.author} · {credit.license}
        </a>
      )}
    </div>
  );
};

export default SiteCover;
