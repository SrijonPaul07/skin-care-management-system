import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ProductsPage from "@/app/(app)/products/page";
import { AppShell } from "@/components/AppShell";
import { RoutineForm } from "@/components/RoutineForm";
import type { ProductSummary } from "@/types";
import { nav, router } from "./setup";
import { demoUser, mockApi, notLoggedIn, renderWithProviders } from "./utils";

const products: ProductSummary[] = [
  {
    id: 1,
    name: "Gentle Foam Cleanser",
    brand: "Dewleaf",
    price: 650,
    is_active: true,
    category_id: 1,
    category_name: "Cleanser",
    skin_types: "Dry, Normal",
    ingredients: "Glycerin",
    user_count: 3,
    avg_rating: 4.5,
    has_allergy_conflict: false,
  },
  {
    id: 2,
    name: "Bright C Serum",
    brand: "Sola",
    price: 1250,
    is_active: true,
    category_id: 3,
    category_name: "Serum",
    skin_types: "Oily",
    ingredients: "Vitamin C, Fragrance",
    user_count: 0,
    avg_rating: null,
    has_allergy_conflict: true,
  },
];

describe("Product list", () => {
  it("renders products from the API and flags allergy conflicts", async () => {
    mockApi({
      "GET /auth/me": { user: demoUser },
      "GET /categories": [],
      "GET /skin-types": [],
      "GET /products": { items: products, page: 1, limit: 12, total: 2, totalPages: 1 },
    });
    renderWithProviders(<ProductsPage />);
    expect(await screen.findByText("Gentle Foam Cleanser")).toBeInTheDocument();
    const serumCard = screen.getByText("Bright C Serum").closest("article")!;
    expect(within(serumCard).getByText(/Allergy warning/)).toBeInTheDocument();
    const cleanserCard = screen.getByText("Gentle Foam Cleanser").closest("article")!;
    expect(within(cleanserCard).queryByText(/Allergy warning/)).not.toBeInTheDocument();
    expect(screen.getByText("৳650")).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    mockApi({
      "GET /auth/me": { user: demoUser },
      "GET /categories": [],
      "GET /skin-types": [],
      "GET /products": { items: [], page: 1, limit: 12, total: 0, totalPages: 1 },
    });
    renderWithProviders(<ProductsPage />);
    expect(await screen.findByText("No products found")).toBeInTheDocument();
  });

  it("shows an error state with a retry button", async () => {
    mockApi({
      "GET /auth/me": { user: demoUser },
      "GET /categories": [],
      "GET /skin-types": [],
      "GET /products": () => ({ status: 500, body: { success: false, message: "Database is not reachable" } }),
    });
    renderWithProviders(<ProductsPage />);
    expect(await screen.findByText("Database is not reachable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("Routine creation form", () => {
  it("requires a name and a product for every step", async () => {
    const onSubmit = vi.fn();
    renderWithProviders(<RoutineForm products={products} onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Save routine" }));
    expect(screen.getByText(/Give the routine a name/)).toBeInTheDocument();
    expect(screen.getByText(/Choose a product or remove this step/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits steps in the order shown, after moving one up", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<RoutineForm products={products} onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Routine name/), "Morning");
    await userEvent.click(screen.getByRole("button", { name: "+ Add step" }));
    const selects = screen.getAllByLabelText("Product");
    await userEvent.selectOptions(selects[0], "1");
    await userEvent.selectOptions(selects[1], "2");
    expect(screen.getByText(/Contains an ingredient from your allergy list/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Move step 2 up" }));
    await userEvent.click(screen.getByRole("button", { name: "Save routine" }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const values = onSubmit.mock.calls[0][0];
    expect(values.name).toBe("Morning");
    expect(values.routine_type).toBe("MORNING");
    expect(values.steps.map((s: { product_id: number }) => s.product_id)).toEqual([2, 1]);
  });
});

describe("Protected routes", () => {
  it("redirects a visitor to /login with the page they wanted", async () => {
    nav.pathname = "/routines";
    mockApi({ "GET /auth/me": () => notLoggedIn });
    renderWithProviders(
      <AppShell>
        <p>Secret content</p>
      </AppShell>,
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login?next=%2Froutines"));
    expect(screen.queryByText("Secret content")).not.toBeInTheDocument();
  });

  it("sends a normal user away from admin pages", async () => {
    nav.pathname = "/admin";
    mockApi({ "GET /auth/me": { user: demoUser } });
    renderWithProviders(
      <AppShell admin>
        <p>Admin content</p>
      </AppShell>,
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  it("shows the page to a logged-in user", async () => {
    mockApi({ "GET /auth/me": { user: demoUser } });
    renderWithProviders(
      <AppShell>
        <p>My dashboard</p>
      </AppShell>,
    );
    expect(await screen.findByText("My dashboard")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
