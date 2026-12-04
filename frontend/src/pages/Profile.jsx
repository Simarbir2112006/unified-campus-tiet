import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };

function Detail({ label, children }) {
  return (
    <div className="professor-detail">
      <div>
        <small>{label}</small>
        <strong>{children}</strong>
      </div>
    </div>
  );
}

/** Signed-in user's own account details. Batch and year come from the
 * student email (e.g. name_be23@thapar.edu -> BE, admitted 2023). */
function Profile() {
  const { user } = useAuth();
  const role = user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "Student";

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <span className="badge">MY PROFILE</span>
          <h1>{user.full_name}</h1>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="professor-card profile-card">
            <div className="professor-details">
              <Detail label="Email">{user.email}</Detail>
              <Detail label="Role">{role}</Detail>
              {user.program_code && user.admission_year && (
                <Detail label="Batch">
                  {user.program_code.toUpperCase()} {user.admission_year}
                </Detail>
              )}
              {user.program_code && (
                <Detail label="Year of study">
                  {user.year_of_study ? `${ORDINAL[user.year_of_study] || user.year_of_study} year` : "Not in a current year"}
                </Detail>
              )}
            </div>
            {user.year_of_study && (
              <div className="profile-links">
                <Link to="/schedule" className="btn secondary">
                  Find my timetable
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default Profile;
