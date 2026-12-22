import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Ban,
  Check,
  Inbox,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_NAME, type AppRole, type RequestableRole } from "@/hooks/useUserRole";
import { PageHeader, StatTile } from "@/components/learning/primitives";
import { ConfigNotice, EmptyState, ErrorState, LoadingState } from "@/components/states";
import { apiTarget, callFunction, errorMessage, getJson } from "@/lib/api";

/**
 * Administration.
 *
 * This is the only screen in the product from which a non-student role is ever
 * granted, and it grants one in exactly one way: by approving a request somebody
 * else submitted. There is no field here for typing a user id and a role,
 * because there is no such endpoint — `review_role_request` is the single write
 * path to `user_roles`, and RLS refuses every other one, including a self-insert
 * from a signed-in browser.
 *
 * Administrator is not in the list of grantable roles. It is created out of
 * band, by someone with database access, and nothing in this application can
 * mint one.
 *
 * Requests reach this queue from two places: /request-access, and the register
 * form's "I am joining as" picker, which the signup trigger converts into a
 * pending request. Neither is verified. A request opened at signup says so in
 * its own justification text, because the difference matters to whoever is about
 * to approve it.
 */

type RequestStatus = "pending" | "approved" | "rejected";

interface RoleRequest {
  id: string;
  user_id: string;
  requested_role: RequestableRole;
  justification: string;
  institution: string | null;
  designation: string | null;
  applicant_name: string | null;
  applicant_email: string | null;
  request_details: Record<string, unknown> | null;
  status: RequestStatus;
  review_note: string | null;
  reviewerName: string | null;
  created_at: string;
  reviewed_at: string | null;
  displayName: string | null;
  email: string | null;
  blockedUntil: string | null;
  blockedReason: string | null;
}

interface PersonRow {
  userId: string;
  displayName: string | null;
  institution: string | null;
  email: string | null;
  pendingRole: string | null;
  blockedUntil: string | null;
  blockedReason: string | null;
  joinedAt: string | null;
  roles: string[];
}

type DurationUnit = "minutes" | "hours" | "days";

const isActiveBlock = (blockedUntil: string | null | undefined): boolean => {
  if (!blockedUntil) return false;
  const time = Date.parse(blockedUntil);
  return Number.isFinite(time) && time > Date.now();
};

/* The API returns roles as plain strings — it reads whatever is in `user_roles`,
   not a TypeScript union — so fall back to the raw value rather than rendering
   "undefined" if the database ever grows a label this build does not know. */
const roleLabel = (role: string) => ROLE_NAME[role as AppRole] ?? role;

const ROLE_BADGE: Record<string, string> = {
  faculty: "border-primary/40 bg-primary/10 text-primary",
  research_expert: "border-info/40 bg-info/10 text-info",
  industry_expert: "border-accent/40 bg-accent/10 text-accent",
  admin: "border-warning/40 bg-warning/10 text-warning",
};

const TABS: Array<{ value: RequestStatus; label: string }> = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const Admin = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<RequestStatus>("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [blockValues, setBlockValues] = useState<Record<string, string>>({});
  const [blockUnits, setBlockUnits] = useState<Record<string, DurationUnit>>({});
  const [peopleSearch, setPeopleSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const configured = apiTarget === "python";

  const requests = useQuery({
    queryKey: ["role-requests", tab],
    enabled: configured,
    queryFn: () => getJson<{ requests: RoleRequest[] }>(`role-requests?status=${tab}`),
  });

  const people = useQuery({
    queryKey: ["admin-users"],
    enabled: configured,
    queryFn: () => getJson<{ users: PersonRow[] }>("admin/users"),
  });

  const invalidateAdmin = () => {
    void queryClient.invalidateQueries({ queryKey: ["role-requests"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    void queryClient.invalidateQueries({ queryKey: ["content-overview"] });
    void queryClient.invalidateQueries({ queryKey: ["user-role"] });
  };

  const review = useMutation({
    mutationFn: (input: { requestId: string; decision: "approved" | "rejected"; note?: string }) =>
      callFunction("role-requests/review", input),
    onSuccess: invalidateAdmin,
  });

  const revoke = useMutation({
    mutationFn: (input: { requestId: string; note?: string }) =>
      callFunction("role-requests/revoke", input),
    onSuccess: invalidateAdmin,
  });

  const blockUser = useMutation({
    mutationFn: (input: {
      userId: string;
      durationValue: number;
      durationUnit: DurationUnit;
      reason?: string;
    }) => callFunction("admin/users/block", input),
    onSuccess: invalidateAdmin,
  });

  const unblockUser = useMutation({
    mutationFn: (userId: string) => callFunction("admin/users/unblock", { userId }),
    onSuccess: invalidateAdmin,
  });

  const staffList = useMemo(() => people.data?.users ?? [], [people.data?.users]);

  const filteredStaff = useMemo(() => {
    const query = peopleSearch.trim().toLowerCase();
    return staffList.filter((person) => {
      if (roleFilter !== "all") {
        if (roleFilter === "pending") {
          if (person.roles.length > 0 || !person.pendingRole) return false;
        } else if (roleFilter === "blocked") {
          if (!isActiveBlock(person.blockedUntil)) return false;
        } else if (!person.roles.includes(roleFilter)) {
          return false;
        }
      }

      if (!query) return true;
      const haystack = [
        person.displayName ?? "",
        person.email ?? "",
        person.institution ?? "",
        person.userId,
        ...person.roles.map(roleLabel),
        person.pendingRole ? roleLabel(person.pendingRole) : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [staffList, peopleSearch, roleFilter]);

  if (!configured) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Administration" title="People and access" />
        <ConfigNotice message="Administration talks to the EduVerse API server, which is not configured in this build. Set VITE_API_URL to the address of the backend and reload. Until then no role can be reviewed from this screen — which is the correct behaviour, not a failure." />
      </div>
    );
  }

  const rows = requests.data?.requests ?? [];
  const staff = staffList;
  const roleCount = (role: string) =>
    staff.filter((person) => person.roles.includes(role)).length;
  const actionError = review.error ?? revoke.error ?? blockUser.error ?? unblockUser.error;
  const anyMutationPending =
    review.isPending || revoke.isPending || blockUser.isPending || unblockUser.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="People and access"
        description="Approving a request is the only way a role is granted in EduVerse. Nothing on this screen can grant an administrator."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile
          label="People"
          value={people.data ? String(staff.length) : "—"}
          icon={<Users className="h-4 w-4" aria-hidden />}
          tone="primary"
        />
        <StatTile label="Faculty" value={people.data ? String(roleCount("faculty")) : "—"} />
        <StatTile
          label="Research experts"
          value={people.data ? String(roleCount("research_expert")) : "—"}
        />
        <StatTile
          label="Industry"
          value={people.data ? String(roleCount("industry_expert")) : "—"}
        />
        <StatTile
          label="Administrators"
          value={people.data ? String(roleCount("admin")) : "—"}
          hint="granted out of band"
          icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
        />
      </div>

      {/* ----------------------------------------------------- role requests */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Inbox className="h-4 w-4" aria-hidden />
          Role requests
        </h2>

        <Tabs value={tab} onValueChange={(value) => setTab(value as RequestStatus)}>
          <TabsList>
            {TABS.map((option) => (
              <TabsTrigger key={option.value} value={option.value} className="text-xs">
                {option.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {actionError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" aria-hidden />
            <AlertDescription className="text-xs">{errorMessage(actionError)}</AlertDescription>
          </Alert>
        ) : null}

        {requests.isLoading ? (
          <LoadingState label="Loading requests…" />
        ) : requests.error ? (
          <ErrorState error={requests.error} onRetry={() => void requests.refetch()} />
        ) : rows.length === 0 ? (
          <Card className="surface-card">
            <CardContent className="p-0">
              <EmptyState
                icon={<Inbox className="h-8 w-8" aria-hidden />}
                title={tab === "pending" ? "Nothing waiting" : `No ${tab} requests`}
                description={
                  tab === "pending"
                    ? "Every request has been dealt with. New ones arrive here as soon as they are submitted."
                    : "Requests appear here once they have been reviewed."
                }
              />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => {
              const own = row.user_id === user?.id;
              const note = notes[row.id] ?? "";
              const busy = review.isPending && review.variables?.requestId === row.id;

              return (
                <Card key={row.id} className="surface-card">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold">
                            {row.displayName ?? row.applicant_name ?? row.email ?? "Applicant"}
                          </h3>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${ROLE_BADGE[row.requested_role] ?? ""}`}
                          >
                            wants {roleLabel(row.requested_role)}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {row.email ? `${row.email} · ` : ""}
                          {row.institution ? `${row.institution} · ` : ""}
                          submitted {new Date(row.created_at).toLocaleString()}
                          {row.reviewed_at
                            ? ` · reviewed ${new Date(row.reviewed_at).toLocaleString()}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-2 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs sm:grid-cols-2">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Full name
                        </span>
                        <span className="font-medium">
                          {row.displayName ?? row.applicant_name ?? "Not provided"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Email
                        </span>
                        <span className="font-mono text-[11px]">
                          {row.email ?? row.applicant_email ?? "Not available"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Requested role
                        </span>
                        <span>{roleLabel(row.requested_role)}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {row.requested_role === "industry_expert"
                            ? "Company / Organisation"
                            : "Institution / University"}
                        </span>
                        <span>{row.institution ?? "Not provided"}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {row.requested_role === "industry_expert"
                            ? "Job title & domain"
                            : "Department & role title"}
                        </span>
                        <span>
                          {row.designation ??
                            (typeof row.request_details?.designation === "string"
                              ? row.request_details.designation
                              : null) ??
                            "Not provided"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Submission source & User ID
                        </span>
                        <span className="font-mono text-[11px]">
                          {row.request_details?.source === "signup_form"
                            ? "Registration form"
                            : row.request_details?.source === "request_access_form"
                              ? "Request access form"
                              : "Form submission"}{" "}
                          · {row.user_id}
                        </span>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Details / Verification / Justification
                        </span>
                        <p className="mt-1 whitespace-pre-wrap rounded border border-border/60 bg-background/60 p-2 text-xs leading-relaxed">
                          {typeof row.request_details?.notes === "string" && row.request_details.notes.trim()
                            ? row.request_details.notes
                            : row.justification}
                        </p>
                      </div>
                    </div>

                    {row.review_note || row.reviewerName ? (
                      <p className="text-xs text-muted-foreground">
                        {row.reviewerName ? (
                          <span className="font-medium">Reviewed by {row.reviewerName}: </span>
                        ) : (
                          <span className="font-medium">Decision note: </span>
                        )}
                        {row.review_note ?? "Approved/Rejected without note"}
                      </p>
                    ) : null}

                    {row.status === "pending" ? (
                      own ? (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <ShieldAlert className="h-3.5 w-3.5 text-warning" aria-hidden />
                          This is your own request. Another administrator has to review it — the
                          server refuses it from you.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <Input
                            value={note}
                            onChange={(event) =>
                              setNotes((current) => ({ ...current, [row.id]: event.target.value }))
                            }
                            maxLength={500}
                            placeholder="Optional note — the requester sees this"
                            className="text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              disabled={anyMutationPending}
                              onClick={() =>
                                review.mutate({
                                  requestId: row.id,
                                  decision: "approved",
                                  note: note.trim() || undefined,
                                })
                              }
                            >
                              <Check className="mr-2 h-3.5 w-3.5" aria-hidden />
                              {busy ? "Working…" : `Grant ${roleLabel(row.requested_role)}`}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={anyMutationPending}
                              onClick={() =>
                                review.mutate({
                                  requestId: row.id,
                                  decision: "rejected",
                                  note: note.trim() || undefined,
                                })
                              }
                            >
                              <X className="mr-2 h-3.5 w-3.5" aria-hidden />
                              Reject
                            </Button>
                          </div>
                        </div>
                      )
                    ) : row.status === "approved" && !own ? (
                      <div className="space-y-2 border-t border-border/60 pt-3">
                        {isActiveBlock(row.blockedUntil) ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs">
                            <span className="text-destructive">
                              Blocked until {new Date(row.blockedUntil!).toLocaleString()}
                              {row.blockedReason ? ` · ${row.blockedReason}` : ""}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={anyMutationPending}
                              onClick={() => unblockUser.mutate(row.user_id)}
                              className="h-7 text-xs"
                            >
                              <Unlock className="mr-1.5 h-3 w-3" aria-hidden />
                              Unblock
                            </Button>
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={note}
                            onChange={(event) =>
                              setNotes((current) => ({ ...current, [row.id]: event.target.value }))
                            }
                            maxLength={500}
                            placeholder="Reason for rejecting or blocking (optional)"
                            className="min-w-[12rem] flex-1 text-xs"
                          />
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={1}
                              max={525600}
                              value={blockValues[row.id] ?? "24"}
                              onChange={(event) =>
                                setBlockValues((current) => ({
                                  ...current,
                                  [row.id]: event.target.value,
                                }))
                              }
                              aria-label="Block duration"
                              className="h-9 w-20 text-xs tabular-nums"
                            />
                            <Select
                              value={blockUnits[row.id] ?? "hours"}
                              onValueChange={(value) =>
                                setBlockUnits((current) => ({
                                  ...current,
                                  [row.id]: value as DurationUnit,
                                }))
                              }
                            >
                              <SelectTrigger className="h-9 w-28 text-xs" aria-label="Block duration unit">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="minutes">Minutes</SelectItem>
                                <SelectItem value="hours">Hours</SelectItem>
                                <SelectItem value="days">Days</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={anyMutationPending}
                            onClick={() =>
                              revoke.mutate({
                                requestId: row.id,
                                note: note.trim() || undefined,
                              })
                            }
                          >
                            <X className="mr-2 h-3.5 w-3.5" aria-hidden />
                            {revoke.isPending && revoke.variables?.requestId === row.id
                              ? "Rejecting…"
                              : `Reject ${roleLabel(row.requested_role)}`}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={anyMutationPending}
                            onClick={() => {
                              const parsed = Math.max(1, Number(blockValues[row.id] ?? "24") || 24);
                              blockUser.mutate({
                                userId: row.user_id,
                                durationValue: Math.round(parsed),
                                durationUnit: blockUnits[row.id] ?? "hours",
                                reason: note.trim() || undefined,
                              });
                            }}
                          >
                            <Ban className="mr-2 h-3.5 w-3.5" aria-hidden />
                            {blockUser.isPending && blockUser.variables?.userId === row.user_id
                              ? "Blocking…"
                              : "Block"}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------ people */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <UserCog className="h-4 w-4" aria-hidden />
            Who holds what
            {people.data ? (
              <span className="font-normal lowercase">
                ({filteredStaff.length} of {staff.length})
              </span>
            ) : null}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={peopleSearch}
                onChange={(event) => setPeopleSearch(event.target.value)}
                placeholder="Search name, email, institution…"
                aria-label="Search users"
                className="h-9 w-56 pl-8 text-xs sm:w-64"
              />
            </div>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-9 w-44 text-xs" aria-label="Filter by role">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="faculty">Faculty</SelectItem>
                <SelectItem value="research_expert">Research expert</SelectItem>
                <SelectItem value="industry_expert">Industry professional</SelectItem>
                <SelectItem value="admin">Administrator</SelectItem>
                <SelectItem value="pending">Pending approval</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {people.isLoading ? (
          <LoadingState label="Loading people…" />
        ) : people.error ? (
          <ErrorState error={people.error} onRetry={() => void people.refetch()} />
        ) : staff.length === 0 ? (
          <Card className="surface-card">
            <CardContent className="p-0">
              <EmptyState
                icon={<Users className="h-8 w-8" aria-hidden />}
                title="No accounts yet"
                description="Nobody has signed up on this installation."
              />
            </CardContent>
          </Card>
        ) : filteredStaff.length === 0 ? (
          <Card className="surface-card">
            <CardContent className="p-0">
              <EmptyState
                icon={<Users className="h-8 w-8" aria-hidden />}
                title="No matching people"
                description="Try clearing the search query or changing the role filter."
              />
            </CardContent>
          </Card>
        ) : (
          <Card className="surface-card overflow-x-auto">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Read from user_roles</CardTitle>
              <CardDescription className="text-xs">
                This table is the authoritative record of who can do what. A role is added to it
                only by approving a request above.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <table className="w-full min-w-[440px] text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left">
                    <th className="pb-2 pr-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Person
                    </th>
                    <th className="pb-2 pr-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Roles
                    </th>
                    <th className="pb-2 text-right text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Joined
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((person) => (
                    <tr key={person.userId} className="border-b border-border/40 last:border-0">
                      <td className="py-2 pr-3">
                        <span className="font-medium">
                          {person.displayName ?? "No display name"}
                        </span>
                        {person.userId === user?.id ? (
                          <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
                        ) : null}
                        {person.institution || person.email ? (
                          <span className="block text-[11px] text-muted-foreground">
                            {[person.email, person.institution].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="flex flex-wrap items-center gap-1">
                          {person.roles.length === 0 ? (
                            <Badge variant="outline" className="text-[10px]">
                              {person.pendingRole
                                ? `Pending ${roleLabel(person.pendingRole)}`
                                : "No active role"}
                            </Badge>
                          ) : (
                            person.roles.map((role) => (
                              <Badge
                                key={role}
                                variant="outline"
                                className={`text-[10px] ${ROLE_BADGE[role] ?? ""}`}
                              >
                                {roleLabel(role)}
                              </Badge>
                            ))
                          )}
                          {isActiveBlock(person.blockedUntil) ? (
                            <>
                              <Badge
                                variant="outline"
                                className="border-destructive/40 bg-destructive/10 text-[10px] text-destructive"
                              >
                                Blocked until {new Date(person.blockedUntil!).toLocaleString()}
                              </Badge>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={anyMutationPending}
                                onClick={() => unblockUser.mutate(person.userId)}
                                className="h-6 px-2 text-[10px]"
                              >
                                Unblock
                              </Button>
                            </>
                          ) : null}
                        </span>
                      </td>
                      <td className="py-2 text-right text-xs tabular-nums text-muted-foreground">
                        {person.joinedAt
                          ? new Date(person.joinedAt).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </section>

      <Card className="surface-card border-primary/20">
        <CardContent className="flex items-start gap-2 p-4 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          <span>
            There is no way to type a role onto an account here, and no request path to
            administrator exists at all — an administrator is created directly in the database by
            someone with access to it. Approving a request is the only write this application ever
            makes to <code className="font-mono">user_roles</code>, and the table's policies refuse
            every other one, including a browser trying to insert a row for itself.
          </span>
        </CardContent>
      </Card>
    </div>
  );
};

export default Admin;
