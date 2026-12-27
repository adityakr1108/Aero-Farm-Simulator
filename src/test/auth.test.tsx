import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthPage from "@/pages/Auth";

const auth = vi.hoisted(() => ({
  requestCode: vi.fn(),
  verifyCode: vi.fn(),
  signInWithGoogle: vi.fn(),
  methods: { emailEnabled: false, googleEnabled: true },
}));

vi.mock("@/lib/api", () => ({ api: { requestCode: auth.requestCode } }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    verifyCode: auth.verifyCode,
    signInWithGoogle: auth.signInWithGoogle,
  }),
  useSignInMethods: () => auth.methods,
}));

beforeEach(() => {
  auth.methods = { emailEnabled: false, googleEnabled: true };
  auth.signInWithGoogle.mockResolvedValue({ error: null });
  auth.requestCode.mockResolvedValue({ ok: true });
  auth.verifyCode.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AeroFarm account screens", () => {
  it("offers Google's sign-in flow and links to account creation in production", () => {
    render(<MemoryRouter><AuthPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Sign in to AeroFarm" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send email code" })).toBeDisabled();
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

  it("sends an email code and verifies it to finish registration", async () => {
    auth.methods = { emailEnabled: true, googleEnabled: true };
    render(<MemoryRouter><AuthPage mode="signup" /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Test Grower" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "grower@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Send email code" }));
    const codeField = await screen.findByLabelText("Verification code");
    expect(auth.requestCode).toHaveBeenCalledWith("grower@example.test", "signup", "Test Grower");
    fireEvent.change(codeField, { target: { value: "012345" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Verify and continue" })); });
    expect(auth.verifyCode).toHaveBeenCalledWith("012345");
  });
});
