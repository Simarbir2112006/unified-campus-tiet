import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchSociety } from "../api/societies";

function SocietyDetail() {
  const { id } = useParams();

  const [society, setSociety] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSociety() {
      setLoading(true);
      setNotFound(false);
      setError(null);

      try {
        const data = await fetchSociety(id);
        if (cancelled) return;

        if (data === null) {
          setNotFound(true);
        } else {
          setSociety(data);
        }
      } catch {
        if (!cancelled) {
          setError("Could not load this society's page. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSociety();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <main>
        <section className="page-hero">
          <div className="container">
            <span className="badge">CAMPUS COMMUNITIES</span>
            <h1>Loading society…</h1>
          </div>
        </section>
      </main>
    );
  }

  if (notFound || error) {
    return (
      <main>
        <section className="page-hero">
          <div className="container">
            <span className="badge">CAMPUS COMMUNITIES</span>

            <h1>{notFound ? "Society not found" : "Something went wrong"}</h1>

            <p>
              {notFound
                ? "This society page doesn't exist or may have been removed."
                : error}
            </p>

            <Link to="/societies" className="btn primary">
              ← Back to Societies
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      {/* PAGE HERO */}
      <section className="page-hero">
        <div className="container">
          <span className="badge">{society.category}</span>

          <h1>{society.name}</h1>

          <p>{society.description}</p>
        </div>
      </section>

      {/* DETAILS */}
      <section className="section professors-section">
        <div className="container">

          <Link to="/societies" className="profile-back-link">
            ← Back to all societies
          </Link>

          <div className="professor-card profile-card">

            <div className="professor-details">

              {society.email && (
                <div className="professor-detail">
                  <span className="detail-icon">✉</span>

                  <div>
                    <small>Email</small>
                    <a href={`mailto:${society.email}`}>{society.email}</a>
                  </div>
                </div>
              )}

              {society.member_count != null && (
                <div className="professor-detail">
                  <span className="detail-icon">◈</span>

                  <div>
                    <small>Members</small>
                    <strong>{society.member_count}</strong>
                  </div>
                </div>
              )}

              {society.presidents && (
                <div className="professor-detail">
                  <span className="detail-icon">★</span>

                  <div>
                    <small>President</small>
                    <strong>{society.presidents}</strong>
                  </div>
                </div>
              )}

              {society.vice_presidents && (
                <div className="professor-detail">
                  <span className="detail-icon">★</span>

                  <div>
                    <small>Vice President</small>
                    <strong>{society.vice_presidents}</strong>
                  </div>
                </div>
              )}

            </div>

            {society.website_url && (
              <div className="profile-links">
                <a
                  href={society.website_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn secondary"
                >
                  Visit Website →
                </a>
              </div>
            )}

          </div>

        </div>
      </section>
    </main>
  );
}

export default SocietyDetail;
