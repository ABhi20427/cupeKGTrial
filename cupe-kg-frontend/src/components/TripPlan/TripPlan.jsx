import React, { useEffect, useMemo, useState } from 'react';
import { useMapContext } from '../../context/MapContext';
import {
  addDays, buildTripPlan, coordsOf, describeMonths, formatDate, formatHours,
  parseDateInput, resolveSite, suggestStartShift, toDateInput,
} from '../../utils/tripPlan';
import './TripPlan.css';

const MODES = [
  ['car', 'Car'], ['train', 'Train'], ['bus', 'Bus'], ['flight', 'Flight'], ['mixed', 'Mixed'],
];
const MAX_DAYS_AT_STOP = 5;

const Warning = ({ warning }) => (
  <p className={`trip-warning trip-warning--${warning.kind}`}>
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M12 3l10 18H2L12 3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v5M12 18v.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <span>{warning.text}</span>
  </p>
);

const TripPlan = () => {
  const { selectedRoute: route, locations, selectRoute, selectLocation, mapInstance } = useMapContext();
  const [startDate, setStartDate] = useState('');
  const [mode, setMode] = useState('car');
  const [stayDays, setStayDays] = useState([]);
  const [collapsed, setCollapsed] = useState(false);

  const stops = useMemo(
    () => (route?.locations || []).map((stop) => resolveSite(stop, locations)),
    [route, locations]
  );

  // A new route starts from its own settings.
  useEffect(() => {
    if (!route) return;
    setStartDate(route.startDate || toDateInput(addDays(new Date(), 14)));
    setMode(route.transportMode || 'car');
    setStayDays((route.locations || []).map((s) => s.days || 1));
    setCollapsed(false);
  }, [route]);

  const options = useMemo(
    () => ({ startDate: parseDateInput(startDate) || undefined, mode }),
    [startDate, mode]
  );
  const plannedStops = useMemo(
    () => stops.map((s, i) => ({ ...s, days: stayDays[i] || s.days || 1 })),
    [stops, stayDays]
  );
  const plan = useMemo(() => buildTripPlan(plannedStops, options), [plannedStops, options]);
  const shift = useMemo(() => suggestStartShift(plannedStops, options), [plannedStops, options]);

  if (!route || stops.length === 0) return null;

  const changeDays = (index, delta) => {
    setStayDays((prev) => prev.map((d, i) => (i === index ? Math.min(MAX_DAYS_AT_STOP, Math.max(1, d + delta)) : d)));
  };

  const flyTo = (stop) => {
    const c = coordsOf(stop);
    if (c && mapInstance) mapInstance.flyTo([c.lat, c.lng], 9, { duration: 0.8 });
  };

  const stopIndex = (stop) => plannedStops.indexOf(stop);
  const warningCount = plan.days.reduce((n, d) => n + d.warnings.length, 0);
  const shiftedStart = shift ? addDays(plan.startDate, shift) : null;

  return (
    <aside className={`trip-plan ${collapsed ? 'is-collapsed' : ''}`} aria-labelledby="trip-plan-title">
      <header className="trip-head">
        <div className="trip-head-text">
          <span className="ui-kicker">Your trip</span>
          <h2 id="trip-plan-title">
            {plan.totalDays} {plan.totalDays === 1 ? 'day' : 'days'} · {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
          </h2>
          <p className="trip-summary">
            About {plan.totalKm.toLocaleString()} km and {formatHours(plan.travelHours)} of travel
            {warningCount > 0 && <> · <strong>{warningCount} {warningCount === 1 ? 'thing' : 'things'} to check</strong></>}
          </p>
        </div>
        <div className="trip-head-actions">
          <button
            type="button"
            className="ui-icon-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Show trip plan' : 'Hide trip plan'}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className="trip-chevron">
              <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <button type="button" className="ui-icon-btn" onClick={() => selectRoute(null)} aria-label="Close trip">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className="trip-body">
          <div className="trip-controls">
            <label>
              <span>Start</span>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </label>
            <label>
              <span>Travel by</span>
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                {MODES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          {shiftedStart && (
            <div className="trip-callout">
              <p>Some sites are closed on the only day you are there. Starting on {formatDate(shiftedStart)} avoids every closure.</p>
              <button type="button" className="ui-btn ui-btn--secondary" onClick={() => setStartDate(toDateInput(shiftedStart))}>
                Start {formatDate(shiftedStart)}
              </button>
            </div>
          )}

          {route.notice && plan.totalDays < route.maxDays && (
            <div className="trip-callout">
              <p>{route.notice}</p>
            </div>
          )}

          {route.maxDays && plan.totalDays > route.maxDays && (
            <div className="trip-callout">
              <p>This plan takes {plan.totalDays} days, more than the {route.maxDays} you asked for. Shorten a stay below.</p>
            </div>
          )}

          <ol className="trip-days">
            {plan.days.map((day) => {
              if (day.kind === 'travel') {
                return (
                  <li key={`d${day.number}`} className="trip-day trip-day--travel">
                    <div className="trip-day-meta">
                      <span className="trip-day-num">Day {day.number}</span>
                      <span className="trip-day-date">{formatDate(day.date)}</span>
                    </div>
                    <div className="trip-day-main">
                      <p className="trip-travel">
                        Travel day: {day.leg.from} → {day.leg.to}
                      </p>
                      <p className="trip-detail">
                        {formatHours(day.leg.hours)} {day.leg.modeLabel} · about {day.leg.distanceKm.toLocaleString()} km
                      </p>
                      {day.warnings.map((w, i) => <Warning key={i} warning={w} />)}
                    </div>
                  </li>
                );
              }

              const { stop } = day;
              const idx = stopIndex(stop);
              return (
                <React.Fragment key={`d${day.number}`}>
                  {day.dayAtStop === 1 && (
                    <li className="trip-stop" aria-label={`Stop ${idx + 1}: ${stop.name}`}>
                      <button type="button" className="trip-stop-name" onClick={() => flyTo(stop)}>
                        <span className="trip-stop-index">{idx + 1}</span>
                        {stop.name}
                      </button>
                      <div className="trip-stay" role="group" aria-label={`Days at ${stop.name}`}>
                        <button type="button" onClick={() => changeDays(idx, -1)} disabled={stop.days <= 1} aria-label="One day fewer">−</button>
                        <span>{stop.days} {stop.days === 1 ? 'day' : 'days'}</span>
                        <button type="button" onClick={() => changeDays(idx, 1)} disabled={stop.days >= MAX_DAYS_AT_STOP} aria-label="One more day">+</button>
                      </div>
                    </li>
                  )}
                  <li className={`trip-day ${day.isClosed ? 'trip-day--closed' : ''}`}>
                    <div className="trip-day-meta">
                      <span className="trip-day-num">Day {day.number}</span>
                      <span className="trip-day-date">{formatDate(day.date)}</span>
                    </div>
                    <div className="trip-day-main">
                      {day.leg && (
                        <p className="trip-detail">
                          Morning: arrive from {day.leg.from}, {formatHours(day.leg.hours)} {day.leg.modeLabel} ({day.leg.distanceKm.toLocaleString()} km)
                        </p>
                      )}
                      <p className="trip-explore">
                        {day.isClosed ? `${stop.name} is closed today` : `Explore ${stop.name}`}
                      </p>
                      {day.dayAtStop === 1 && stop.openingHours && (
                        <p className="trip-detail">Open {stop.openingHours}</p>
                      )}
                      {day.dayAtStop === 1 && stop.bestMonths?.length > 0 && (
                        <p className="trip-detail">Best season: {describeMonths(stop.bestMonths)}</p>
                      )}
                      {day.dayAtStop === 1 && stop.visitNote && <p className="trip-note">{stop.visitNote}</p>}
                      {day.warnings.map((w, i) => <Warning key={i} warning={w} />)}
                      {day.dayAtStop === 1 && stop.id && (
                        <button type="button" className="trip-link" onClick={() => selectLocation(stop)}>
                          About {stop.name}
                        </button>
                      )}
                    </div>
                  </li>
                </React.Fragment>
              );
            })}
          </ol>

          <p className="trip-footnote">
            Travel times are estimates. Opening hours and closing days can change, so check with the site before you go.
          </p>
        </div>
      )}
    </aside>
  );
};

export default TripPlan;
