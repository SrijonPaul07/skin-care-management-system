"use client";

import { useState } from "react";
import { Alert, Badge, Button, ConfirmDialog, Dialog, ErrorState, Loading, PageHeader, TextArea, TextField } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Category } from "@/types";

export default function AdminCategoriesPage() {
  const { notify } = useToast();
  const { data, loading, error, reload } = useApi(() => api.get<Category[]>("/categories"));
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [toggling, setToggling] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Categories group products. A category with products cannot be deleted, so it is deactivated instead."
        actions={<Button onClick={() => setEditing("new")}>New category</Button>}
      />
      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-cream-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-cream-200 text-cream-600">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Name</th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">Products</th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">Active</th>
                <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-cream-600">{c.description}</p>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.product_count}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.active_product_count}</td>
                  <td className="px-3 py-3">
                    <Badge tone={c.is_active ? "green" : "gray"}>{c.is_active ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">
                    <Button variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
                    <Button variant="ghost" onClick={() => setToggling(c)}>{c.is_active ? "Deactivate" : "Activate"}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "New category" : "Edit category"}>
        {editing && (
          <CategoryForm
            category={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={(msg) => {
              notify(msg);
              setEditing(null);
              reload();
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Deactivate category?" : "Activate category?"}
        message={
          toggling?.is_active
            ? `${toggling.name} will be hidden from the catalog filters. Its products stay in the database.`
            : `${toggling?.name} will be shown again.`
        }
        confirmLabel={toggling?.is_active ? "Deactivate" : "Activate"}
        danger={!!toggling?.is_active}
        busy={busy}
        onCancel={() => setToggling(null)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.patch(`/categories/${toggling!.id}/status`, { is_active: !toggling!.is_active });
            notify("Category updated");
            setToggling(null);
            reload();
          } catch (err) {
            notify(errorMessage(err), "error");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function CategoryForm({
  category,
  onSaved,
  onCancel,
}: {
  category?: Category;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return setError("Name must be at least 2 characters.");
        setBusy(true);
        setError(null);
        const body = { name: name.trim(), description: description.trim() || null };
        try {
          if (category) await api.put(`/categories/${category.id}`, body);
          else await api.post("/categories", body);
          onSaved(category ? "Category updated" : "Category created");
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      {error && <Alert>{error}</Alert>}
      <TextField label="Name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} required />
      <TextArea label="Description" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Save</Button>
      </div>
    </form>
  );
}
