"use client";

import { useState } from "react";
import { EmptyState, ErrorState, Loading, PageHeader, Pagination } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { AuditLog, Paged } from "@/types";

export default function AuditLogsPage() {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<AuditLog> & { actions: string[] }>("/admin/audit-logs", { action, page, limit: 25 }),
    [action, page],
  );

  return (
    <div>
      <PageHeader title="Audit log" description="Important actions, newest first. Rows are written by the API and by database triggers." />
      <div className="mb-4 max-w-xs">
        <label htmlFor="audit-action" className="mb-1.5 block text-sm font-medium">Action</label>
        <select
          id="audit-action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="block min-h-11 w-full rounded-lg border border-cream-300 bg-white px-3 text-base"
        >
          <option value="">All actions</option>
          {data?.actions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No log entries" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-cream-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-cream-200 text-cream-600">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Time</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Action</th>
                  <th scope="col" className="px-3 py-3 font-semibold">By</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Record</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-cream-600">{formatDateTime(l.created_at)}</td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold">{l.action}</td>
                    <td className="px-3 py-2.5">{l.user_name ?? <span className="text-cream-500">System</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-cream-600">
                      {l.entity_type ? `${l.entity_type} #${l.entity_id}` : "—"}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs text-cream-600 [overflow-wrap:anywhere]">
                      {l.details ? JSON.stringify(l.details) : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="entries" />
        </>
      )}
    </div>
  );
}
