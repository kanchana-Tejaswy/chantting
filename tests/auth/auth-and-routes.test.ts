import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  emailOnlySchema,
  isValidIanaTimezone,
  onboardingSchema,
  resetPasswordSchema,
  sanitizeRedirectPath,
  signInSchema,
  signUpSchema,
} from "@/lib/auth/validation";
import {
  buildAuthRedirectPath,
  isProtectedRoute,
} from "@/lib/auth/route-guard";
import { resetRateLimitStore } from "@/lib/security/rate-limit";

const mockAuth = {
  getClaims: vi.fn(),
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
};

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: mockAuth,
  })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: mockAuth,
  })),
}));

class RedirectError extends Error {
  constructor(public readonly location: string) {
    super(`NEXT_REDIRECT:${location}`);
  }
}

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectError(url);
  }),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ host: "localhost:3000" })),
}));

import { updateSession } from "@/lib/supabase/proxy";
import {
  requestPasswordResetAction,
  signInWithPasswordAction,
  signOutAction,
  signUpWithPasswordAction,
  updatePasswordAction,
} from "@/app/auth/actions";

describe("Phase 3 auth validation, redirects, and protected routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key_12345";
  });

  it("validates auth and onboarding schemas accurately", () => {
    expect(
      signInSchema.safeParse({
        email: "Devotee@Example.ORG ",
        password: "password123",
      }).success
    ).toBe(true);

    expect(
      signUpSchema.safeParse({
        displayName: "Radhika",
        email: "bad-email",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      signUpSchema.safeParse({
        displayName: "Radhika",
        email: "radhika@example.org",
        password: "password123",
        confirmPassword: "password123",
      }).success
    ).toBe(true);

    expect(
      signUpSchema.safeParse({
        displayName: "Radhika",
        email: "radhika@example.org",
        password: "password123",
        confirmPassword: "mismatched-password",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "new-password-123",
        confirmPassword: "different-password",
      }).success
    ).toBe(false);

    expect(
      emailOnlySchema.safeParse({ email: "devotee@example.org" }).success
    ).toBe(true);

    expect(isValidIanaTimezone("Asia/Kolkata")).toBe(true);
    expect(isValidIanaTimezone("Invalid/Zone")).toBe(false);

    const parsedCustom = onboardingSchema.safeParse({
      displayName: "Aradhya",
      timezone: "Asia/Kolkata",
      dailyRoundTarget: "16",
      carryForwardPolicy: "custom",
      maxCarryCap: "12",
    });
    expect(parsedCustom.success).toBe(true);
    if (parsedCustom.success) {
      expect(parsedCustom.data.customCarryRule).toEqual({ max_carry_cap: 12 });
    }
  });

  it("prevents open redirects and detects protected routes", () => {
    const maliciousVectors = [
      "https://evil.example",
      "http://evil.example",
      "//evil.example",
      "///evil.example",
      "/\\evil.example",
      "/\\\\evil.example",
      "javascript:alert(1)",
      "data:text/html,xss",
      "vbscript:msgbox(1)",
      "%2F%2Fevil.example",
      "\\evil.example",
      "\\\\evil.example",
      "evil.example",
      "/%09/evil.example",
      "/%2e%2e/evil.example",
      "/\t/evil.example",
      "/\r\n/evil.example",
      "/\r/evil.example",
      "/\n/evil.example",
      "//evil.example/%2f..",
      "https:evil.example",
      "jav\tascript:alert(1)",
      "  https://evil.example",
      "  //evil.example",
      "  /\\evil.example",
      "/\\/evil.example",
      "/;@evil.example",
      "/%5C%5Cevil.example",
      "/%5cevil.example",
      "/%00evil.example",
      "/\x00/evil.example",
      "/\x1f/evil.example",
    ];

    for (const vector of maliciousVectors) {
      expect(sanitizeRedirectPath(vector)).toBe("/sadhana");
    }

    // Legitimate paths preserved
    expect(sanitizeRedirectPath("/sadhana")).toBe("/sadhana");
    expect(sanitizeRedirectPath("/sadhana/chant")).toBe("/sadhana/chant");
    expect(sanitizeRedirectPath("/rooms/vrindavan")).toBe("/rooms/vrindavan");
    expect(sanitizeRedirectPath("/account")).toBe("/account");
    expect(sanitizeRedirectPath("/onboarding?edit=1")).toBe("/onboarding?edit=1");
    expect(sanitizeRedirectPath("/sadhana?tab=history#today")).toBe("/sadhana?tab=history#today");

    expect(isProtectedRoute("/sadhana")).toBe(true);
    expect(isProtectedRoute("/sadhana/chant")).toBe(true);
    expect(isProtectedRoute("/onboarding")).toBe(true);
    expect(isProtectedRoute("/rooms")).toBe(true);
    expect(isProtectedRoute("/")).toBe(false);
    expect(isProtectedRoute("/auth")).toBe(false);
    expect(isProtectedRoute("/design-system")).toBe(false);

    expect(buildAuthRedirectPath("/sadhana/chant")).toBe(
      "/auth?next=%2Fsadhana%2Fchant"
    );
  });

  it("redirects unauthenticated requests on protected routes in proxy updateSession()", async () => {
    mockAuth.getClaims.mockResolvedValue({ data: null, error: null });

    const req = new NextRequest("http://localhost:3000/sadhana");
    const res = await updateSession(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/auth?next=%2Fsadhana"
    );

    const publicReq = new NextRequest("http://localhost:3000/design-system");
    const publicRes = await updateSession(publicReq);
    expect(publicRes.status).toBe(200);
  });

  it("permits authenticated requests on protected routes in proxy updateSession()", async () => {
    mockAuth.getClaims.mockResolvedValue({
      data: { claims: { sub: "11111111-1111-4111-8111-111111111111" } },
      error: null,
    });

    const req = new NextRequest("http://localhost:3000/sadhana");
    const res = await updateSession(req);
    expect(res.status).toBe(200);

    // Authenticated visitors on "/" can view the public landing page (status 200)
    const homeReq = new NextRequest("http://localhost:3000/");
    const homeRes = await updateSession(homeReq);
    expect(homeRes.status).toBe(200);

    // Authenticated visitors on "/auth?next=..." redirect to the next target
    const authReq = new NextRequest(
      "http://localhost:3000/auth?next=%2Fsadhana%2Fchant"
    );
    const authRes = await updateSession(authReq);
    expect(authRes.status).toBe(307);
    expect(authRes.headers.get("location")).toBe(
      "http://localhost:3000/sadhana/chant"
    );
  });

  it("handles sign-up verification, unconfirmed sign-in, password reset, and sign-out", async () => {
    // 1. Sign up requiring email confirmation
    mockAuth.signUp.mockResolvedValue({
      data: { user: { id: "u1" }, session: null },
      error: null,
    });
    const signUpForm = new FormData();
    signUpForm.set("displayName", "Madhava");
    signUpForm.set("email", "madhava@example.org");
    signUpForm.set("password", "strong-pass-123");
    const signUpResult = await signUpWithPasswordAction({}, signUpForm);
    expect(signUpResult.needsEmailVerification).toBe(true);
    expect(signUpResult.pendingEmail).toBe("madhava@example.org");

    // 1b. Password mismatch rejects cleanly
    const mismatchForm = new FormData();
    mismatchForm.set("displayName", "Madhava");
    mismatchForm.set("email", "madhava@example.org");
    mismatchForm.set("password", "strong-pass-123");
    mismatchForm.set("confirmPassword", "different-pass-456");
    const mismatchResult = await signUpWithPasswordAction({}, mismatchForm);
    expect(mismatchResult.error).toBe("Passwords do not match.");

    // 1c. Preserves next redirect parameter to onboarding
    const signUpNextForm = new FormData();
    signUpNextForm.set("displayName", "Madhava");
    signUpNextForm.set("email", "madhava@example.org");
    signUpNextForm.set("password", "strong-pass-123");
    signUpNextForm.set("confirmPassword", "strong-pass-123");
    signUpNextForm.set("next", "/rooms/vrindavan");
    mockAuth.signUp.mockResolvedValueOnce({
      data: { user: { id: "u1" }, session: { access_token: "tok" } },
      error: null,
    });
    await expect(signUpWithPasswordAction({}, signUpNextForm)).rejects.toThrow(
      "NEXT_REDIRECT:/onboarding?next=%2Frooms%2Fvrindavan"
    );

    // 2. Auto-confirmed sign up redirects to onboarding
    mockAuth.signUp.mockResolvedValue({
      data: { user: { id: "u1" }, session: { access_token: "tok" } },
      error: null,
    });
    await expect(signUpWithPasswordAction({}, signUpForm)).rejects.toThrow(
      "NEXT_REDIRECT:/onboarding"
    );

    // 3. Unconfirmed sign-in surfaces resend option
    mockAuth.signInWithPassword.mockResolvedValue({
      error: { message: "Email not confirmed" },
    });
    const signInForm = new FormData();
    signInForm.set("email", "madhava@example.org");
    signInForm.set("password", "strong-pass-123");
    const signInErr = await signInWithPasswordAction({}, signInForm);
    expect(signInErr.needsEmailVerification).toBe(true);

    // 4. Forgot password triggers resetPasswordForEmail
    mockAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const forgotForm = new FormData();
    forgotForm.set("email", "madhava@example.org");
    const forgotRes = await requestPasswordResetAction({}, forgotForm);
    expect(forgotRes.message).toContain("password reset link");

    // 5. Update password requires active recovery user
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const resetForm = new FormData();
    resetForm.set("password", "new-strong-pass-123");
    resetForm.set("confirmPassword", "new-strong-pass-123");
    const resetErr = await updatePasswordAction({}, resetForm);
    expect(resetErr.error).toContain("expired");

    // 6. Existing account sign-up surfaces non-revealing generic response (anti-enumeration)
    mockAuth.signUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });
    const dupRes = await signUpWithPasswordAction({}, signUpForm);
    expect(dupRes.needsEmailVerification).toBe(true);
    expect(dupRes.message).toContain("registration received");
    expect(dupRes.error).toBeUndefined();

    // 7. Sign out redirects home
    mockAuth.signOut.mockResolvedValue({ error: null });
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/");
  });

  it("enforces rate limiting on server actions for repeated abusive requests", async () => {
    mockAuth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });

    const signInForm = new FormData();
    signInForm.set("email", "brute-force@example.org");
    signInForm.set("password", "bad-password-123");

    // Consume up to the per-email limit (10 attempts)
    for (let i = 0; i < 10; i++) {
      const res = await signInWithPasswordAction({}, signInForm);
      expect(res.error).toContain("Incorrect email or password");
    }

    // The 11th attempt is rate-limited at the application tier
    const rateLimitedRes = await signInWithPasswordAction({}, signInForm);
    expect(rateLimitedRes.error).toContain("Too many sign-in attempts");

    // Password reset rate limiting (limit: 5 attempts per window)
    mockAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const resetForm = new FormData();
    resetForm.set("email", "spammer@example.org");
    for (let i = 0; i < 5; i++) {
      const res = await requestPasswordResetAction({}, resetForm);
      expect(res.message).toContain("password reset link");
    }
    const resetLimited = await requestPasswordResetAction({}, resetForm);
    expect(resetLimited.error).toContain("Too many password reset requests");
  });
});

