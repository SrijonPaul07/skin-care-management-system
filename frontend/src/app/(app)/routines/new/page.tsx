"use client";

import { useRouter } from "next/navigation";
import { useActiveProducts } from "@/components/ProductSelect";
import { RoutineForm } from "@/components/RoutineForm";
import { ErrorState, Loading, PageHeader } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api } from "@/lib/api";
import type { Routine } from "@/types";

export default function NewRoutinePage() {
  const router = useRouter();
  const { notify } = useToast();
  const { data, loading, error, reload } = useActiveProducts();

  return (
    <div>
      <PageHeader title="New routine" description="Add the products in the order you use them." />
      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "Could not load products"} onRetry={reload} />
      ) : (
        <RoutineForm
          products={data.items}
          onCancel={() => router.push("/routines")}
          onSubmit={async (values) => {
            const routine = await api.post<Routine>("/routines", values);
            notify("Routine created");
            router.push(`/routines/${routine.id}`);
          }}
        />
      )}
    </div>
  );
}
