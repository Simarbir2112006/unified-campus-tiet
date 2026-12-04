import { Link } from "react-router-dom";
import { CalendarDays, GraduationCap, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PageBody, PageHeader, PageShell } from "@/components/patterns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };
const ROLE_ICON = { admin: ShieldCheck, faculty: GraduationCap };

function Detail({ label, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-small font-semibold text-ink-600">{label}</dt>
      <dd className="text-body break-words text-ink-900">{children}</dd>
    </div>
  );
}

/** Signed-in user's own account details. Batch and year come from the
 * student email (e.g. name_be23@thapar.edu -> BE, admitted 2023). */
function Profile() {
  const { user } = useAuth();
  const role = user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "Student";
  const RoleIcon = ROLE_ICON[user.role] || UserRound;

  return (
    <PageShell>
      <PageHeader title="Your profile" description="The details on your campus account." />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-2 md:items-start">
          <Card as="section" aria-labelledby="profile-account">
            <CardHeader>
              <CardTitle as="h2" id="profile-account">
                Account
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-5">
                <Detail label="Name">{user.full_name}</Detail>
                <Detail label="Email">{user.email}</Detail>
                <Detail label="Role">
                  <Badge className="mt-0.5">
                    <RoleIcon aria-hidden="true" className="size-3.5" />
                    {role}
                  </Badge>
                </Detail>
              </dl>
            </CardContent>
          </Card>

          {user.program_code && (
            <Card as="section" aria-labelledby="profile-study">
              <CardHeader>
                <CardTitle as="h2" id="profile-study">
                  Studies
                </CardTitle>
                <CardDescription>Worked out from your Thapar email address.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <dl className="flex flex-col gap-5">
                  {user.admission_year && (
                    <Detail label="Batch">
                      <span className="tabular-nums">
                        {user.program_code.toUpperCase()} {user.admission_year}
                      </span>
                    </Detail>
                  )}
                  <Detail label="Year of study">
                    {user.year_of_study ? `${ORDINAL[user.year_of_study] || user.year_of_study} year` : "Not in a current year"}
                  </Detail>
                </dl>
                {user.year_of_study && (
                  <Button asChild variant="secondary" className="self-start">
                    <Link to="/schedule">
                      <CalendarDays aria-hidden="true" />
                      Find my timetable
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </PageBody>
    </PageShell>
  );
}

export default Profile;
