import { useEffect, useState } from "react";
import { GraduationCap, KeyRound, Link2, Link2Off, ShieldCheck, TriangleAlert, User, UserPlus, Users, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DataTable, ErrorState, FilterBar, FormDialog, InlineAlert } from "@/components/patterns";
import { fetchAdminUsers, linkProfessorUser, resetUserPassword, unlinkProfessorUser } from "../api/admin";
import { useReturnFocus } from "./admin/admin1-return-focus";
import { CreateFacultyAccount, OneTimeLink, ProfessorPicker } from "./FacultyAccountForms";

const ROLE_ICONS = { admin: ShieldCheck, faculty: GraduationCap, student: User };

function RoleBadge({ role }) {
  const Icon = ROLE_ICONS[role] || User;
  return (
    <Badge className="capitalize">
      <Icon aria-hidden="true" className="size-3.5" />
      {role}
    </Badge>
  );
}

function formatCreated(value) {
  return value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "-";
}

/** Users with their email-format flag. A professor whose official email
 * matches is only suggested: linking (which grants the faculty role) always
 * takes the admin's click. */
function AdminUsersPanel({ token }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pickerFor, setPickerFor] = useState(null);
  const [creating, setCreating] = useState(false);
  const [resetLink, setResetLink] = useState(null);
  // { title, description, submitLabel, success, action }: replaces window.confirm
  const [confirm, setConfirm] = useState(null);
  const [confirmError, setConfirmError] = useState(null);
  const focus = useReturnFocus();

  function load() {
    setLoadError(null);
    fetchAdminUsers(token, search.trim())
      .then(setUsers)
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const timeout = setTimeout(load, 250);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, search]);

  async function run(action, success) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setPickerFor(null);
      if (success) toast.success(success);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function closeCreate() {
    setCreating(false);
    focus.restore();
  }

  function closeResetLink() {
    setResetLink(null);
    focus.restore();
  }

  function ask(details) {
    setConfirmError(null);
    setConfirm(details);
  }

  async function runConfirmed() {
    setBusy(true);
    setConfirmError(null);
    try {
      await confirm.action();
      if (confirm.success) toast.success(confirm.success);
      setConfirm(null);
      focus.restore();
      setPickerFor(null);
      load();
    } catch (err) {
      setConfirmError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function resetPassword(user) {
    focus.remember();
    ask({
      title: "Reset password?",
      description: `Create a single-use set-password link for ${user.email}? Any earlier link stops working; their current password keeps working until the link is used.`,
      submitLabel: "Create link",
      action: async () => setResetLink(await resetUserPassword(token, user.id)),
    });
  }

  function link(user, professorId, professorName) {
    ask({
      title: "Link to professor?",
      description: `Link ${user.full_name} (${user.email}) to ${professorName}? This gives them the faculty role.`,
      submitLabel: "Link account",
      success: `Linked to ${professorName}`,
      action: () => linkProfessorUser(token, professorId, user.id),
    });
  }

  const pickerUser = users.find((u) => u.id === pickerFor);

  const columns = [
    {
      key: "full_name",
      header: "Name",
      sortable: true,
      className: "min-w-56",
      cell: (u) => (
        <div className="flex flex-col gap-1 py-2">
          <span className="font-semibold break-words text-ink-900">{u.full_name}</span>
          {(u.program_code && u.admission_year) || u.year_of_study ? (
            <span className="text-caption text-ink-600">
              {u.program_code && u.admission_year && `${u.program_code.toUpperCase()} ${u.admission_year}`}
              {u.program_code && u.admission_year && u.year_of_study && " · "}
              {u.year_of_study && `Year ${u.year_of_study}`}
            </span>
          ) : null}
          {u.linked_professor_id && (
            <span className="flex items-center gap-1 text-caption text-ink-600">
              <Link2 aria-hidden="true" className="size-3.5" />
              Linked to {u.linked_professor_name}
            </span>
          )}
          {u.suggested_professor_id && (
            <span className="flex items-center gap-1 text-caption text-ink-600">
              <Wand2 aria-hidden="true" className="size-3.5" />
              Suggested (same email): {u.suggested_professor_name}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      sortable: true,
      className: "min-w-56",
      cell: (u) => (
        <div className="flex flex-col items-start gap-1 py-2">
          <span className="break-all">{u.email}</span>
          {u.email_format === "unrecognised" && (
            <Badge className="is-status [--status:var(--color-warning)]">
              <TriangleAlert aria-hidden="true" className="size-3.5" />
              Email format not recognised
            </Badge>
          )}
        </div>
      ),
    },
    { key: "role", header: "Role", sortable: true, cell: (u) => <RoleBadge role={u.role} /> },
    {
      key: "created_at",
      header: "Created",
      sortable: true,
      className: "whitespace-nowrap tabular-nums",
      cell: (u) => <time dateTime={u.created_at}>{formatCreated(u.created_at)}</time>,
    },
  ];

  function rowActions(u) {
    if (u.role === "guest") return []; // the shared guest account can't be reset or linked
    const actions = [{ label: "Reset password", icon: KeyRound, disabled: busy, onSelect: () => resetPassword(u) }];
    if (u.linked_professor_id) {
      actions.push({
        label: "Unlink professor",
        icon: Link2Off,
        disabled: busy,
        onSelect: () => run(() => unlinkProfessorUser(token, u.linked_professor_id), "Professor unlinked"),
      });
    } else {
      if (u.suggested_professor_id) {
        actions.push({ label: "Link suggested professor", icon: Wand2, disabled: busy, onSelect: () => { focus.remember(); link(u, u.suggested_professor_id, u.suggested_professor_name); } });
      }
      if (u.role !== "admin") {
        actions.push({ label: "Link professor…", icon: Link2, onSelect: () => { focus.remember(); setPickerFor(u.id); } });
      }
    }
    return actions;
  }

  return (
    <section aria-labelledby="admin-users" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="admin-users" className="font-display text-h3 font-semibold text-wine-900">Users</h2>
        <Button
          className="self-start sm:self-auto"
          onClick={() => {
            focus.remember();
            setCreating(true);
          }}
        >
          <UserPlus aria-hidden="true" />
          Create faculty account
        </Button>
      </div>

      <FilterBar
        search={{ value: search, onChange: setSearch, placeholder: "Search by name or email", label: "Search users" }}
        count={loading ? undefined : `${users.length} shown`}
      />

      {error && <InlineAlert>{error}</InlineAlert>}

      {loadError ? (
        <ErrorState title="Couldn't load users" onRetry={load}>{loadError}</ErrorState>
      ) : (
        <DataTable
          caption="Users"
          columns={columns}
          rows={users}
          loading={loading}
          pageSize={25}
          rowLabel={(u) => u.full_name}
          rowActions={rowActions}
          empty={{ icon: Users, title: "No users match", body: "Try another name or email, or clear the search." }}
        />
      )}

      <Dialog open={creating} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create faculty account</DialogTitle>
            <DialogDescription>Pick a professor without an account, then confirm their @thapar.edu email.</DialogDescription>
          </DialogHeader>
          <CreateFacultyAccount token={token} onCreated={load} onCancel={closeCreate} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!pickerUser}
        onOpenChange={(open) => {
          if (open) return;
          setPickerFor(null);
          focus.restore();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link a professor</DialogTitle>
            <DialogDescription>
              {pickerUser && `Choose the professor record for ${pickerUser.full_name} (${pickerUser.email}).`}
            </DialogDescription>
          </DialogHeader>
          <ProfessorPicker busy={busy} onPick={(p) => {
            setPickerFor(null);
            link(pickerUser, p.id, p.name);
          }} />
        </DialogContent>
      </Dialog>

      <FormDialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (open) return;
          setConfirm(null);
          focus.restore();
        }}
        title={confirm?.title}
        description={confirm?.description}
        submitLabel={confirm?.submitLabel}
        submitting={busy}
        error={confirmError}
        onSubmit={runConfirmed}
      />

      <Dialog open={!!resetLink} onOpenChange={(open) => !open && closeResetLink()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set-password link</DialogTitle>
            <DialogDescription>Send this link to the user so they can choose a new password.</DialogDescription>
          </DialogHeader>
          {resetLink && <OneTimeLink result={resetLink} onDone={closeResetLink} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default AdminUsersPanel;
