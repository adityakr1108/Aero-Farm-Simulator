import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthPage from "@/pages/Auth";

const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithGoogle: vi.fn(),
  methods: { emailEnabled: false, googleEnabled: true },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    signUp: auth.signUp,
    signInWithGoogle: auth.signInWithGoogle,
  }),
  useSignInMethods: () => auth.methods,
}));

beforeEach(() => {
  auth.methods = { emailEnabled: false, googleEnabled: true };
  auth.signInWithGoogle.mockResolvedValue({ error: null });
  auth.signUp.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AeroFarm account screens", () => {
  it("offers Google's sign-in flow and links to account creation in production", () => {
    render(<MemoryRouter><AuthPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
    expect(screen.queryByLabelText("Email address")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce();
  });

  it("allows a Google-only visitor to start account creation", () => {
    render(<MemoryRouter><AuthPage mode="signup" /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    fireEvent.click(screen.getByRole("button", { name: "Sign up with Google" }));
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce();
  });

  it("shows a confirmation screen after an email registration when enabled", async () => {
    auth.methods = { emailEnabled: true, googleEnabled: true };
    render(<MemoryRouter><AuthPage mode="signup" /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Test Grower" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "grower@example.test" } });
    fireEvent.change(screen.getByLabelText("Password", { selector: "input" }), { target: { value: "test-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith("grower@example.test", "test-password", "Test Grower");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
  });
});
