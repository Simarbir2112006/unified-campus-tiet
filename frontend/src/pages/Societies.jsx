import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchCategories, fetchSocieties, SOCIETIES_PAGE_SIZE } from "../api/societies";
import Pagination from "../components/Pagination";

const CATEGORY_ICONS = {
  Technical: "⌘",
  Cultural: "♫",
  Academic: "▣",
};

function iconFor(category) {
  return CATEGORY_ICONS[category] || "●";
}

function Societies() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [categories, setCategories] = useState(["All"]);
  const [societies, setSocieties] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchCategories()
      .then((data) => setCategories(["All", ...data]))
      .catch(() => {
        // Category list is a secondary enhancement; keep default "All" only.
      });
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetchSocieties({ search, category, page })
        .then((data) => {
          setSocieties(data.items);
          setTotal(data.total);
        })
        .catch(() => setError("Could not load societies. Please try again."))
        .finally(() => setLoading(false));
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, category, page]);

  const pageCount = Math.max(1, Math.ceil(total / SOCIETIES_PAGE_SIZE));

  return (
    <main>
      {/* PAGE HERO */}
      <section className="page-hero">
        <div className="container">
          <span className="badge">CAMPUS COMMUNITIES</span>

          <h1>Find your community.</h1>

          <p>
            Explore technical, cultural, academic and sports societies around
            campus.
          </p>
        </div>
      </section>

      {/* SOCIETIES */}
      <section className="section">
        <div className="container">

          {/* SEARCH + FILTER */}
          <div className="society-controls">
            <div className="society-search">
              <input
                type="text"
                placeholder="Search societies..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="society-filters">
              {categories.map((item) => (
                <button
                  key={item}
                  className={`filter-btn ${
                    category === item ? "active" : ""
                  }`}
                  onClick={() => {
                    setCategory(item);
                    setPage(1);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* RESULTS */}
          {loading ? (
            <div className="empty-state">
              <h2>Loading societies…</h2>
            </div>
          ) : error ? (
            <div className="empty-state">
              <h2>Something went wrong</h2>
              <p>{error}</p>
            </div>
          ) : societies.length > 0 ? (
            <div className="society-grid">
              {societies.map((society) => (
                <Link
                  to={`/societies/${society.id}`}
                  className="society-card"
                  key={society.id}
                >

                  <div className="society-icon">
                    {iconFor(society.category)}
                  </div>

                  <div className="society-content">
                    <span className="society-category">
                      {society.category}
                    </span>

                    <h2>{society.name}</h2>

                    <p>{society.description}</p>

                    <span className="society-link">
                      Explore Society →
                    </span>
                  </div>

                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>No societies found</h2>
              <p>
                Try searching for something else or choose another category.
              </p>
            </div>
          )}

          {!loading && !error && societies.length > 0 && (
            <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
          )}

        </div>
      </section>
    </main>
  );
}

export default Societies;
