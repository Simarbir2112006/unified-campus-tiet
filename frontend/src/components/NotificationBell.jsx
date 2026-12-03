import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchMyNotifications, markAllNotificationsRead, markNotificationRead } from "../api/booking";

function fmt(iso) {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
}

function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef(null);

  function load() {
    fetchMyNotifications().then(setNotifications).catch(() => {});
  }

  useEffect(() => {
    const timer = setTimeout(load, 0);
    const interval = setInterval(load, 30000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  async function openNotification(n) {
    if (!n.read_at) {
      await markNotificationRead(n.id).catch(() => {});
    }
    setOpen(false);
    navigate(`/appointments/${n.appointment_id}`);
    load();
  }

  return (
    <div className="notification-wrapper" ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="notification-bell"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        🔔
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>
      {open && (
        <div className="notification-dropdown" role="menu">
          <div className="admin-list-row-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => markAllNotificationsRead().then(load)}
              disabled={unreadCount === 0}
            >
              Mark all read
            </button>
          </div>
          {notifications.length === 0 && <p>No notifications yet.</p>}
          {notifications.map((n) => (
            <button
              type="button"
              key={n.id}
              className={`notification-item ${n.read_at ? "" : "unread"}`}
              style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", cursor: "pointer" }}
              onClick={() => openNotification(n)}
            >
              {n.message}
              <div className="tt-meta">{fmt(n.created_at)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
