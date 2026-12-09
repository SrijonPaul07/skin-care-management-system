import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import { validateRegistration } from "@/lib/validation";
import { router } from "./setup";
import { demoUser, mockApi, notLoggedIn, renderWithProviders } from "./utils";

describe("Login form", () => {
  it("shows field errors when submitted empty and does not call the API", async () => {
    const fetchMock = mockApi({ "GET /auth/me": () => notLoggedIn });
    renderWithProviders(<LoginPage />);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Enter your email or phone")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/auth/login"))).toBe(false);
  });

  it("logs in and redirects to the dashboard", async () => {
    mockApi({ "GET /auth/me": () => notLoggedIn, "POST /auth/login": { user: demoUser } });
    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/Email/), "ayesha@example.com");
    await userEvent.type(screen.getByLabelText(/Password/), "Demo@1234");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard"));
  });

  it("can show and hide the typed password", async () => {
    mockApi({ "GET /auth/me": () => notLoggedIn });
    renderWithProviders(<LoginPage />);
    const field = screen.getByLabelText(/Password/);
    await userEvent.type(field, "Demo@1234");
    expect(field).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveValue("Demo@1234");
    await userEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(field).toHaveAttribute("type", "password");
  });

  it("shows the server's message for wrong credentials", async () => {
    mockApi({
      "GET /auth/me": () => notLoggedIn,
      "POST /auth/login": () => ({ status: 401, body: { success: false, message: "Incorrect email or password" } }),
    });
    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/Email/), "ayesha@example.com");
    await userEvent.type(screen.getByLabelText(/Password/), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password");
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("Registration form", () => {
  it("validates input with the same rules as the API", () => {
    const ok = validateRegistration({
      full_name: "Test User",
      email: "t@example.com",
      password: "Passw0rd",
      confirm: "Passw0rd",
      date_of_birth: "",
    });
    expect(ok).toEqual({});

    const bad = validateRegistration({
      full_name: "A",
      email: "nope",
      password: "letters",
      confirm: "other",
      date_of_birth: "2999-01-01",
    });
    expect(Object.keys(bad).sort()).toEqual(["confirm", "date_of_birth", "email", "full_name", "password"]);
  });

  it("shows a mismatch error and blocks submit", async () => {
    const fetchMock = mockApi({ "GET /auth/me": () => notLoggedIn });
    renderWithProviders(<RegisterPage />);
    await userEvent.type(screen.getByLabelText(/Full name/), "Test User");
    await userEvent.type(screen.getByLabelText(/^Email/), "t@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), "Passw0rd");
    await userEvent.type(screen.getByLabelText(/Confirm password/), "Different1");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/auth/register"))).toBe(false);
  });

  it("shows a duplicate email error from the API on the email field", async () => {
    mockApi({
      "GET /auth/me": () => notLoggedIn,
      "POST /auth/register": () => ({
        status: 409,
        body: { success: false, message: "An account with this email already exists" },
      }),
    });
    renderWithProviders(<RegisterPage />);
    await userEvent.type(screen.getByLabelText(/Full name/), "Test User");
    await userEvent.type(screen.getByLabelText(/^Email/), "ayesha@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), "Passw0rd");
    await userEvent.type(screen.getByLabelText(/Confirm password/), "Passw0rd");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("An account with this email already exists")).toBeInTheDocument();
  });
});
