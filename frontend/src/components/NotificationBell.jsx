import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { fetchMyNotifications, markAllNotificationsRead, markNotificationRead } from "../api/booking";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const when = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();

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

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  async function openNotification(n) {
    if (!n.read_at) {
      await markNotificationRead(n.id).catch(() => {});
    }
    navigate(`/appointments/${n.appointment_id}`);
    load();
  }

  function markAll() {
    markAllNotificationsRead()
      .then(() => {
        toast.success("All notifications marked as read");
        load();
      })
      .catch(() => toast.error("Could not mark notifications as read. Try again."));
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="focus-ring relative grid size-11 place-items-center rounded-pill text-ink-900 transition-colors hover:bg-tint data-[state=open]:bg-tint"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
      >
        <Bell aria-hidden="true" className="size-[22px]" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-pill bg-primary px-1 text-[11px] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-cream-50"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(380px,calc(100vw-24px))] max-h-[min(70vh,520px)]">
        <DropdownMenuLabel className="flex items-baseline justify-between gap-3">
          <span className="text-body font-semibold text-ink-900">Notifications</span>
          {unreadCount > 0 && <span className="tabular-nums">{unreadCount} unread</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notifications.length === 0 && <p className="px-3 py-6 text-center text-small text-ink-600">No notifications yet.</p>}
        {notifications.map((n) => (
          <DropdownMenuItem key={n.id} onSelect={() => openNotification(n)} className="items-start gap-3 py-2.5">
            <span
              aria-hidden="true"
              className={cn("mt-2 size-2 shrink-0 rounded-pill", n.read_at ? "bg-transparent" : "bg-primary")}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn("text-small", n.read_at ? "text-ink-600" : "font-semibold text-ink-900")}>
                {!n.read_at && <span className="sr-only">Unread: </span>}
                {n.message}
              </span>
              <time dateTime={n.created_at} className="text-caption text-ink-600">
                {when.format(new Date(n.created_at))}
              </time>
            </span>
          </DropdownMenuItem>
        ))}
        {notifications.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={unreadCount === 0} onSelect={markAll}>
              <CheckCheck aria-hidden="true" />
              Mark all read
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default NotificationBell;
