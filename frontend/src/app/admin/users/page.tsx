"use client";

import { useEffect, useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, Loading, PageHeader, Pagination } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { AdminUser, Paged } from "@/types";

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [toggling, setToggling] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const [temporary, setTemporary] = useState<{ name: string; password: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<AdminUser>>("/admin/users", { q: query, page, limit: 20 }),
    [query, page],
  );

  async function confirmReset() {
    if (!resetting) return;
    setBusy(true);
    try {
      const res = await api.post<{ temporary_password: string }>(`/admin/users/${resetting.id}/reset-password`);
      setTemporary({ name: resetting.full_name, password: res.temporary_password });
      setResetting(null);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function confirmToggle() {
    if (!toggling) return;
    setBusy(true);
    try {
      await api.patch(`/admin/users/${toggling.id}/status`, { is_active: !toggling.is_active });
      notify(`${toggling.full_name} ${toggling.is_active ? "deactivated" : "activated"}`);
      setToggling(null);
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Users" description="Search users, reset a forgotten password, and activate or deactivate accounts. Deactivated users cannot log in." />
      <div role="search" className="mb-4 max-w-md">
        <label htmlFor="user-search" className="mb-1.5 block text-sm font-medium">
          Search by name or email
        </label>
        <input
          id="user-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="block min-h-11 w-full rounded-lg border border-cream-300 bg-white px-3 text-base focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30"
        />
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No users found" message="Try another name or email." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-cream-200 bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-cream-200 text-cream-600">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Name</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Role</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Routines</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Appointments</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Joined</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium">{u.full_name}</p>
                      <p className="text-cream-600">{u.email}</p>
                    </td>
                    <td className="px-3 py-3">{u.role === "ADMIN" ? <Badge tone="blue">Admin</Badge> : "User"}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{u.routine_count}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{u.appointment_count}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatDate(u.created_at.slice(0, 10))}</td>
                    <td className="px-3 py-3">
                      <Badge tone={u.is_active ? "green" : "pink"}>{u.is_active ? "Active" : "Deactivated"}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-2 text-right">
                      {u.id !== me?.id && (
                        <>
                          <Button variant="ghost" onClick={() => setResetting(u)}>
                            Reset password<span className="sr-only"> for {u.full_name}</span>
                          </Button>
                          <Button variant={u.is_active ? "ghost" : "secondary"} onClick={() => setToggling(u)}>
                            {u.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="users" />
        </>
      )}

      <ConfirmDialog
        open={!!resetting}
        title="Reset this password?"
        message={`${resetting?.full_name}'s current password will stop working. You will get a temporary password to give them (for example at the front desk or by phone).`}
        confirmLabel="Reset password"
        busy={busy}
        onConfirm={confirmReset}
        onCancel={() => setResetting(null)}
      />

      <Dialog open={!!temporary} onClose={() => setTemporary(null)} title="Temporary password">
        <p className="text-cream-700">Give this password to {temporary?.name}. Ask them to change it from their profile after logging in.</p>
        <p className="mt-4 select-all rounded-2xl bg-cream-100 px-4 py-3 text-center font-mono text-xl tracking-wider">{temporary?.password}</p>
        <p className="mt-2 text-sm text-cream-600">It is shown only once.</p>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => setTemporary(null)}>Done</Button>
        </div>
      </Dialog>

      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Deactivate this account?" : "Activate this account?"}
        message={
          toggling?.is_active
            ? `${toggling.full_name} will be logged out and unable to log in. Their data is kept.`
            : `${toggling?.full_name} will be able to log in again.`
        }
        confirmLabel={toggling?.is_active ? "Deactivate" : "Activate"}
        danger={!!toggling?.is_active}
        busy={busy}
        onConfirm={confirmToggle}
        onCancel={() => setToggling(null)}
      />
    </div>
  );
}
