/** "Good morning" / "Good afternoon" / "Good evening" for a local time. */
export function greeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** The one-line summary under the dashboard greeting. */
export function daySummary({ group, todaysClasses, todaysClosures = [] }) {
  if (!group) return "Choose your group on the timetable to see your classes here.";
  if (todaysClosures.length > 0) return `${todaysClosures[0].title} today.`;
  const n = todaysClasses.length;
  if (n === 0) return `No classes today for ${group}.`;
  return `${n} ${n === 1 ? "class" : "classes"} today for ${group}.`;
}
