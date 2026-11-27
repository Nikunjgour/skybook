"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Search,
  Shield,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import type { AdminUser, PaginationMeta, UserRole } from "@/types";
import { useAuth } from "@/context/AuthContext";
import {
  ApiError,
  deleteAdminUserApi,
  getAdminUsersApi,
  updateAdminUserApi,
} from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { DataTable, type DataTableColumn } from "@/components/admin/DataTable";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type UserActionModal =
  | { type: "role"; user: AdminUser; nextRole: UserRole }
  | { type: "block"; user: AdminUser; nextBlocked: boolean }
  | { type: "delete"; user: AdminUser }
  | null;

// Ye AdminUsersPage component admin ko saare users search/filter karne, role change karne, block/unblock karne aur delete karne deta hai. Input: koi nahi. Output: users management JSX.
export default function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<UserActionModal>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Filters, search ya page change par /api/admin/users se users fetch karte hain
  useEffect(() => {
    let cancelled = false;
    getAdminUsersApi({
      search: appliedSearch || undefined,
      role: roleFilter,
      status: statusFilter,
      page,
      limit: 10,
    })
      .then((data) => {
        if (!cancelled) {
          setUsers(data.users);
          setPagination(data.pagination);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Failed to load users list."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appliedSearch, roleFilter, statusFilter, page, reloadKey]);

  // Ye helper users table reload karne ke liye state update karta hai. Input: koi nahi. Output: void.
  function triggerReload() {
    setIsLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  }

  // Ye handler ConfirmDialog confirm hone par role change, block/unblock ya user delete API call karta hai. Input: koi nahi. Output: Promise<void>.
  async function handleConfirmAction() {
    if (!pendingAction) return;
    setIsMutating(true);
    setActionError(null);
    setActionMessage(null);

    try {
      if (pendingAction.type === "role") {
        await updateAdminUserApi(pendingAction.user.id, {
          role: pendingAction.nextRole,
        });
        setActionMessage(
          `${pendingAction.user.name}'s role has been updated to "${pendingAction.nextRole}".`
        );
      } else if (pendingAction.type === "block") {
        await updateAdminUserApi(pendingAction.user.id, {
          isBlocked: pendingAction.nextBlocked,
        });
        setActionMessage(
          pendingAction.nextBlocked
            ? `${pendingAction.user.name} has been blocked.`
            : `${pendingAction.user.name} has been unblocked.`
        );
      } else if (pendingAction.type === "delete") {
        const res = await deleteAdminUserApi(pendingAction.user.id);
        setActionMessage(res.message);
      }
      setPendingAction(null);
      triggerReload();
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError("An error occurred while updating the user.");
      }
      setPendingAction(null);
    } finally {
      setIsMutating(false);
    }
  }

  const columns: Array<DataTableColumn<AdminUser>> = [
    {
      key: "user",
      header: "User",
      render: (row) => {
        const isSelf = currentAdmin?.id === row.id;
        return (
          <div>
            <p className="font-semibold text-slate-900">
              {row.name}{" "}
              {isSelf && (
                <span className="ml-1 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                  YOU
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">{row.email}</p>
          </div>
        );
      },
    },
    {
      key: "role",
      header: "Role",
      render: (row) => (
        <Badge variant={row.role === "admin" ? "sky" : "neutral"}>
          {row.role === "admin" ? "Admin" : "User"}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.isBlocked ? "danger" : "success"}>
          {row.isBlocked ? "Blocked" : "Active"}
        </Badge>
      ),
    },
    {
      key: "bookings",
      header: "Bookings",
      render: (row) => (
        <span className="font-semibold text-slate-800">
          {row.bookingsCount}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDate(row.createdAt.slice(0, 10))}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (row) => {
        const isSelf = currentAdmin?.id === row.id;
        const nextRole: UserRole = row.role === "admin" ? "user" : "admin";

        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={isSelf && row.role === "admin"}
              title={
                isSelf
                  ? "You cannot change your own role"
                  : `Change role to ${nextRole}`
              }
              onClick={() =>
                setPendingAction({ type: "role", user: row, nextRole })
              }
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              {row.role === "admin" ? "Make User" : "Make Admin"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={isSelf}
              title={
                isSelf
                  ? "You cannot block your own account"
                  : row.isBlocked
                    ? "Unblock user"
                    : "Block user"
              }
              onClick={() =>
                setPendingAction({
                  type: "block",
                  user: row,
                  nextBlocked: !row.isBlocked,
                })
              }
              className={
                row.isBlocked
                  ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  : "border-amber-200 text-amber-700 hover:bg-amber-50"
              }
            >
              {row.isBlocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  Unblock
                </>
              ) : (
                <>
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Block
                </>
              )}
            </Button>

            <button
              type="button"
              disabled={isSelf}
              title={isSelf ? "You cannot delete your own account" : "Delete user"}
              aria-label={isSelf ? "You cannot delete your own account" : `Delete user ${row.name}`}
              onClick={() => setPendingAction({ type: "delete", user: row })}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  let dialogTitle = "";
  let dialogDescription = "";
  let dialogConfirmLabel = "Confirm";
  let dialogVariant: "danger" | "primary" = "primary";

  if (pendingAction?.type === "role") {
    dialogTitle = `Change role to ${pendingAction.nextRole}?`;
    dialogDescription = `${pendingAction.user.name} (${pendingAction.user.email})'s role will be changed from "${pendingAction.user.role}" to "${pendingAction.nextRole}".`;
    dialogConfirmLabel = `Set as ${pendingAction.nextRole}`;
    dialogVariant = pendingAction.nextRole === "user" ? "danger" : "primary";
  } else if (pendingAction?.type === "block") {
    dialogTitle = pendingAction.nextBlocked
      ? "Block this user?"
      : "Unblock this user?";
    dialogDescription = pendingAction.nextBlocked
      ? `${pendingAction.user.name} will not be able to sign in until unblocked.`
      : `${pendingAction.user.name} will regain access to sign in to SkyBook.`;
    dialogConfirmLabel = pendingAction.nextBlocked ? "Block User" : "Unblock User";
    dialogVariant = pendingAction.nextBlocked ? "danger" : "primary";
  } else if (pendingAction?.type === "delete") {
    dialogTitle = "Delete this user?";
    dialogDescription = `${pendingAction.user.name} will be deleted and all of their confirmed bookings will be cancelled, releasing their seats.`;
    dialogConfirmLabel = "Yes, Delete User";
    dialogVariant = "danger";
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
          Access &amp; Accounts
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Users</h1>
      </div>

      {actionMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionMessage}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      <Card padding="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setIsLoading(true);
            setAppliedSearch(searchInput.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name or email..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <select
            aria-label="Filter users by role"
            value={roleFilter}
            onChange={(e) => {
              setPage(1);
              setIsLoading(true);
              setRoleFilter(e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="all">All Roles</option>
            <option value="user">Users</option>
            <option value="admin">Admins</option>
          </select>

          <select
            aria-label="Filter users by status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setIsLoading(true);
              setStatusFilter(e.target.value);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>

          <Button type="submit" size="sm" className="h-10">
            Search
          </Button>
        </form>
      </Card>

      <DataTable
        columns={columns}
        data={users}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={triggerReload}
        emptyIcon={<Users className="h-7 w-7" aria-hidden="true" />}
        emptyTitle="No users found"
        emptyDescription="Try adjusting your search term or role/status filters."
        pagination={pagination}
        onPageChange={(nextPage) => {
          setIsLoading(true);
          setPage(nextPage);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel={dialogConfirmLabel}
        variant={dialogVariant}
        isLoading={isMutating}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
