import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import AssistantPage from "@/app/(app)/assistant/page";
import CartPage from "@/app/(app)/cart/page";
import LoginPage from "@/app/login/page";
import QuizPage from "@/app/(app)/quiz/page";
import { router } from "./setup";
import { demoUser, mockApi, notLoggedIn, renderWithProviders } from "./utils";

function bodyOf(fetchMock: ReturnType<typeof mockApi>, path: string) {
  const call = fetchMock.mock.calls.find(([u, init]) => String(u).includes(path) && init?.method === "POST");
  return call ? JSON.parse(String(call[1]!.body)) : undefined;
}

describe("Login (Glowwy)", () => {
  it("accepts a phone number and sends 'remember me'", async () => {
    const fetchMock = mockApi({ "GET /auth/me": () => notLoggedIn, "POST /auth/login": { user: demoUser } });
    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/Email or phone/), "01711000001");
    await userEvent.type(screen.getByLabelText(/^Password/), "Demo@1234");
    await userEvent.click(screen.getByRole("checkbox", { name: "Remember me" })); // on by default -> off
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(bodyOf(fetchMock, "/auth/login")).toEqual({ email: "01711000001", password: "Demo@1234", remember: false });
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });
});

describe("Skin quiz", () => {
  it("walks through the steps and saves everything in one request", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": { user: demoUser },
      "GET /profile": { profile: null, concerns: [], allergies: [] },
      "GET /skin-types": [
        { id: 2, name: "Oily" },
        { id: 3, name: "Combination" },
        { id: 6, name: "Unknown" },
      ],
      "GET /skin-concerns": [
        { id: 1, name: "Acne" },
        { id: 26, name: "Dullness" },
      ],
      "GET /ingredients": [{ id: 9, name: "Fragrance", product_count: 3 }],
      "POST /profile/quiz": { profile: null, concerns: [], allergies: [] },
    });
    renderWithProviders(<QuizPage />);

    expect(await screen.findByText("Step 1 of 5")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Unknown/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the skin type");

    await userEvent.click(screen.getByRole("radio", { name: /Combination/ }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Acne & breakouts" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Step 3 of 5")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "High" }));
    await userEvent.click(screen.getByRole("radio", { name: "Glowy" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Fragrance" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await userEvent.click(screen.getByRole("button", { name: "Finish Quiz" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/quiz/results"));
    expect(bodyOf(fetchMock, "/profile/quiz")).toEqual({
      skin_type_id: 3,
      concern_ids: [1],
      sensitivity: "HIGH",
      primary_goal: "GLOW",
      budget_min: 800,
      budget_max: 4000,
      allergy_ids: [9],
    });
  });
});

describe("Glowwy Assistant", () => {
  it("shows suggestions, sends a question and renders the reply", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": { user: demoUser },
      "GET /assistant/messages": {
        messages: [],
        suggestions: ["How do I layer products?"],
        mode: "builtin",
        disclaimer: "General skincare education only — not a diagnosis.",
      },
      "POST /assistant/messages": () => ({
        status: 201,
        body: {
          success: true,
          data: {
            question: { id: 1, role: "USER", content: "How do I layer products?", created_at: "2026-12-09T08:00:00Z" },
            answer: { id: 2, role: "ASSISTANT", content: "Thinnest to thickest:\n- Cleanser\n- Serum", created_at: "2026-12-09T08:00:01Z" },
            mode: "builtin",
          },
        },
      }),
    });
    renderWithProviders(<AssistantPage />);
    expect(await screen.findByRole("heading", { name: "Glowwy Assistant" })).toBeInTheDocument();
    expect(screen.getByText(/not a diagnosis/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "How do I layer products?" }));
    expect(await screen.findByText("Thinnest to thickest:")).toBeInTheDocument();
    expect(screen.getByText("Serum")).toBeInTheDocument();
    expect(bodyOf(fetchMock, "/assistant/messages")).toEqual({ content: "How do I layer products?" });
  });
});

describe("Cart checkout", () => {
  it("validates the delivery form before placing a cash-on-delivery order", async () => {
    const fetchMock = mockApi({
      "GET /auth/me": { user: { ...demoUser, phone: "01711000001" } },
      "GET /cart": {
        items: [
          {
            product_id: 5,
            name: "Cloud Gel Cream",
            brand: "Glowwy Lab",
            size_label: "50 ml",
            category_name: "Moisturizer",
            price: 980,
            stock_quantity: 20,
            is_active: true,
            quantity: 2,
            line_total: 1960,
            has_allergy_conflict: false,
          },
        ],
        total: 1960,
        count: 2,
      },
      "POST /orders": () => ({ status: 201, body: { success: true, data: { id: 41 } } }),
    });
    renderWithProviders(<CartPage />);
    expect(await screen.findByRole("link", { name: "Cloud Gel Cream" })).toBeInTheDocument();

    const place = screen.getByRole("button", { name: /Place order/ });
    await userEvent.click(place);
    expect(screen.getByText("Please give the full address")).toBeInTheDocument();
    expect(bodyOf(fetchMock, "/orders")).toBeUndefined();

    await userEvent.type(screen.getByLabelText(/Delivery address/), "House 12, Road 5, Dhanmondi, Dhaka");
    await userEvent.click(place);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/orders?placed=41"));
    expect(bodyOf(fetchMock, "/orders")).toEqual({
      shipping_name: "Ayesha Rahman",
      shipping_phone: "01711000001",
      shipping_address: "House 12, Road 5, Dhanmondi, Dhaka",
    });
  });
});
