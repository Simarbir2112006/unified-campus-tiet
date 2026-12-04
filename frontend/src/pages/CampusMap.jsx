import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import campusMapImage from "../assets/campus-map.png";
import { LOCATION_CATEGORIES, fetchAllLocations } from "../api/campus";

function matches(location, text) {
  const needle = text.trim().toLowerCase();
  if (!needle) return true;
  return [location.name, location.code, location.description].some((v) => v && v.toLowerCase().includes(needle));
}

function CampusMap() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") || "";
  const category = params.get("category") || "All";
  const selectedId = Number(params.get("id")) || null;
  const code = params.get("code");

  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const pinRef = useRef(null);

  useEffect(() => {
    fetchAllLocations()
      .then(setLocations)
      .catch((err) => setError(err.message || "Could not load locations."))
      .finally(() => setLoading(false));
  }, []);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "" || v === "All") next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  }

  // ?code=C (from a cabin or timetable room link) selects that building.
  const selected =
    locations.find((l) => l.id === selectedId) || (code && locations.find((l) => l.code === code.toUpperCase())) || null;
  const visible = locations.filter((l) => (category === "All" || l.category === category) && matches(l, search));
  const hasPin = selected && selected.map_x !== null && selected.map_y !== null;

  // On phones the map scrolls sideways; bring the pin into view when the selection changes.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pinRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" });
  }, [selected?.id]);

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">CAMPUS NAVIGATION</span>
          <h1>Explore your campus.</h1>
          <p>Find buildings, classrooms, labs, hostels and facilities.</p>
        </div>
      </section>

      <section className="section campus-map-section">
        <div className="container">
          <div className="lf-controls">
            <div className="lf-search">
              <label htmlFor="map-search" className="visually-hidden">Search locations</label>
              <input
                id="map-search"
                type="search"
                placeholder="Search a building, room code or hostel…"
                value={search}
                onChange={(e) => update({ q: e.target.value })}
              />
            </div>
            <div className="lf-filters">
              {["All", ...LOCATION_CATEGORIES].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`filter-btn ${category === c ? "active" : ""}`}
                  aria-pressed={category === c}
                  onClick={() => update({ category: c })}
                >
                  {c === "All" ? "All" : c.charAt(0).toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="map-layout">
            <div className="real-campus-map map-image-wrap">
              {/* Pin percentages resolve against this inner box, which is exactly the image size. */}
              <div className="map-image-inner">
                <img src={campusMapImage} alt="Campus map of Thapar Institute" width="4655" height="2246" />
                {hasPin && (
                  <span
                    ref={pinRef}
                    className="map-pin"
                    style={{ left: `${selected.map_x}%`, top: `${selected.map_y}%` }}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            <div className="location-panel campus-location-panel" aria-live="polite">
              {selected ? (
                <>
                  <span className="society-category">{selected.category}</span>
                  <h2>{selected.name}</h2>
                  {selected.code && (
                    <p className="location-type">
                      Rooms and cabins with code <strong>{selected.code}</strong> are in this building.
                    </p>
                  )}
                  {selected.description && <p>{selected.description}</p>}
                  <p className="tt-meta">{hasPin ? "Marked with a pin on the map." : "Not marked on the map image yet."}</p>
                </>
              ) : (
                <p>Select a location to see it on the map.</p>
              )}
            </div>
          </div>

          {error && <p className="admin-error" role="alert">{error}</p>}
          {loading ? (
            <p>Loading locations…</p>
          ) : visible.length === 0 ? (
            <div className="empty-state">
              <h2>No locations found</h2>
              <p>Try another search or category.</p>
            </div>
          ) : (
            <div className="location-grid">
              {visible.map((location) => (
                <button
                  type="button"
                  key={location.id}
                  className={`location-card ${selected?.id === location.id ? "selected" : ""}`}
                  aria-pressed={selected?.id === location.id}
                  onClick={() => update({ id: location.id, code: null })}
                >
                  <span className="location-card-icon" aria-hidden="true">+</span>
                  <span>
                    <strong>{location.name}</strong>
                    <small>
                      {location.category}
                      {location.code ? ` · ${location.code}` : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default CampusMap;
