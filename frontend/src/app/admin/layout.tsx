import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/ui";

// Every page in this folder needs an ADMIN user.
// Suspense: the shell reads the current URL, which is only known in the browser.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <AppShell admin>{children}</AppShell>
    </Suspense>
  );
}
