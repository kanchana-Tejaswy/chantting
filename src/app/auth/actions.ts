"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  emailOnlySchema,
  resetPasswordSchema,
  sanitizeRedirectPath,
  signInSchema,
  signUpSchema,
} from "@/lib/auth/validation";
import {
  consumeRateLimit,
  extractClientIpFromHeaders,
} from "@/lib/security/rate-limit";

export interface AuthActionState {
  error?: string;
  message?: string;
  needsEmailVerification?: boolean;
  pendingEmail?: string;
}

function safeRevalidateRootLayout() {
  try {
    revalidatePath("/", "layout");
  } catch {
    // Non-Next test runners execute actions outside a static generation store
  }
}

function formatFriendlyAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Use the eye icon to verify your password, or select Reset if needed.";
  }
  if (lower.includes("email not confirmed")) {
    return "Your email address is not confirmed yet. Check your inbox or spam folder for the verification link, or click Resend below.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many email requests in a short period. Please wait a few minutes and try again.";
  }
  if (
    lower.includes("fetch failed") ||
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("timeout")
  ) {
    return "Unable to connect to the authentication service. Please check your internet connection or verify the server status.";
  }
  return rawMessage;
}

async function getRequestOrigin(): Promise<string> {
  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSite) {
    try {
      const parsed = new URL(configuredSite);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated host allowlist
    }
  }

  // Auto-detect Vercel deployment URLs if NEXT_PUBLIC_SITE_URL is not explicitly configured
  const vercelEnvUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelEnvUrl) {
    const candidate = vercelEnvUrl.startsWith("http")
      ? vercelEnvUrl
      : `https://${vercelEnvUrl}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to request headers
    }
  }

  const headerStore = await headers();
  const rawHost =
    headerStore.get("x-forwarded-host") ??
    headerStore.get("host") ??
    "localhost:3000";
  const hostOnly = rawHost.split(",")[0]!.trim();
  const hostname = hostOnly.replace(/:\d+$/, "").toLowerCase();

  const isLocalHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]";

  const rawProto = headerStore.get("x-forwarded-proto") ?? (isLocalHost ? "http" : "https");
  const proto = rawProto === "https" ? "https" : "http";
  return `${proto}://${hostOnly}`;
}

export async function signInWithPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please check your sign-in details.",
    };
  }

  const headerStore = await headers();
  const clientIp = extractClientIpFromHeaders(headerStore);

  const ipRate = consumeRateLimit({
    bucket: "auth_signin_ip",
    identifier: clientIp,
    limit: 30,
    windowMs: 5 * 60 * 1000,
  });
  if (!ipRate.allowed) {
    return {
      error: "Too many sign-in attempts from this network. Please wait a few minutes before trying again.",
    };
  }

  const emailRate = consumeRateLimit({
    bucket: "auth_signin_email",
    identifier: parsed.data.email,
    limit: 10,
    windowMs: 5 * 60 * 1000,
  });
  if (!emailRate.allowed) {
    return {
      error: "Too many sign-in attempts for this account. Please wait a few minutes before trying again.",
    };
  }

  const nextPath = sanitizeRedirectPath(
    formData.get("next")?.toString(),
    "/sadhana"
  );

  let supabase: Awaited<ReturnType<typeof createClient>>;
  let signInResult: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;
  try {
    supabase = await createClient();
    signInResult = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  const { error } = signInResult;
  if (error) {
    const lower = error.message.toLowerCase();
    return {
      error: formatFriendlyAuthError(error.message),
      needsEmailVerification: lower.includes("email not confirmed"),
      pendingEmail: lower.includes("email not confirmed")
        ? parsed.data.email
        : undefined,
    };
  }

  // Persist pre-authentication language selection to user profile
  const selectedLang = formData.get("language")?.toString();
  if (selectedLang) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({ preferred_language: selectedLang })
          .eq("id", user.id);
      }
    } catch {
      // Non-blocking preference sync failure
    }
  }

  safeRevalidateRootLayout();
  redirect(sanitizeRedirectPath(nextPath, "/sadhana"));
}

export async function signUpWithPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword") || undefined,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please review your registration details.",
    };
  }

  const headerStore = await headers();
  const clientIp = extractClientIpFromHeaders(headerStore);

  const ipRate = consumeRateLimit({
    bucket: "auth_signup_ip",
    identifier: clientIp,
    limit: 15,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRate.allowed) {
    return {
      error: "Too many registration attempts from this network. Please wait a few minutes before trying again.",
    };
  }

  const emailRate = consumeRateLimit({
    bucket: "auth_signup_email",
    identifier: parsed.data.email,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });
  if (!emailRate.allowed) {
    return {
      error: "Too many registration attempts for this email. Please wait a few minutes before trying again.",
    };
  }

  const rawNext = formData.get("next")?.toString();
  const nextTarget = sanitizeRedirectPath(rawNext, "/onboarding");
  const onboardingDestination =
    nextTarget === "/onboarding" || nextTarget.startsWith("/onboarding?")
      ? nextTarget
      : `/onboarding?next=${encodeURIComponent(nextTarget)}`;

  const origin = await getRequestOrigin();
  const selectedLang = formData.get("language")?.toString() || "en";

  let supabase: Awaited<ReturnType<typeof createClient>>;
  let signUpResult: Awaited<ReturnType<typeof supabase.auth.signUp>>;
  try {
    supabase = await createClient();
    signUpResult = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.displayName,
          preferred_language: selectedLang,
        },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(onboardingDestination)}`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  const { data, error } = signUpResult;
  if (error) {
    return { error: formatFriendlyAuthError(error.message) };
  }

  // Anti-enumeration: When user already exists and anti-enumeration is active, Supabase returns identities: []
  // Return non-revealing success message to prevent account discovery
  if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
    console.info("[auth] Registration received for existing identity; dispatching generic verification response");
    return {
      message:
        "Account registration received. Please check your email for confirmation instructions, or sign in if you already have an account.",
      needsEmailVerification: true,
      pendingEmail: parsed.data.email,
    };
  }

  // If email confirmation is disabled on the project, session is returned immediately
  if (data.session) {
    if (data.user?.id) {
      try {
        await supabase
          .from("profiles")
          .update({ preferred_language: selectedLang })
          .eq("id", data.user.id);
      } catch {
        // Non-blocking
      }
    }
    safeRevalidateRootLayout();
    redirect(sanitizeRedirectPath(onboardingDestination, "/onboarding"));
  }

  return {
    message:
      "Account created. Please verify your email using the confirmation link we sent, then sign in to finish onboarding.",
    needsEmailVerification: true,
    pendingEmail: parsed.data.email,
  };
}

export async function resendVerificationAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = emailOnlySchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please enter a valid email.",
    };
  }

  const headerStore = await headers();
  const clientIp = extractClientIpFromHeaders(headerStore);

  const rate = consumeRateLimit({
    bucket: "auth_resend_email",
    identifier: `${clientIp}:${parsed.data.email}`,
    limit: 5,
    windowMs: 5 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      error: "Too many verification requests for this email. Please wait a few minutes before trying again.",
    };
  }

  const rawNext = formData.get("next")?.toString();
  const nextTarget = sanitizeRedirectPath(rawNext, "/onboarding");
  const onboardingDestination =
    nextTarget === "/onboarding" || nextTarget.startsWith("/onboarding?")
      ? nextTarget
      : `/onboarding?next=${encodeURIComponent(nextTarget)}`;

  const origin = await getRequestOrigin();
  let resendResult: Awaited<ReturnType<Awaited<ReturnType<typeof createClient>>["auth"]["resend"]>>;
  try {
    const supabase = await createClient();
    resendResult = await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(onboardingDestination)}`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  const { error } = resendResult;
  if (error) {
    return { error: formatFriendlyAuthError(error.message) };
  }

  return {
    message: `Verification email re-sent to ${parsed.data.email}.`,
    needsEmailVerification: true,
    pendingEmail: parsed.data.email,
  };
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = emailOnlySchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
    };
  }

  const headerStore = await headers();
  const clientIp = extractClientIpFromHeaders(headerStore);

  const rate = consumeRateLimit({
    bucket: "auth_reset_email",
    identifier: `${clientIp}:${parsed.data.email}`,
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return {
      error: "Too many password reset requests for this email. Please wait a few minutes before trying again.",
    };
  }

  const origin = await getRequestOrigin();
  let resetResult: Awaited<ReturnType<Awaited<ReturnType<typeof createClient>>["auth"]["resetPasswordForEmail"]>>;
  try {
    const supabase = await createClient();
    resetResult = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/auth/reset-password")}`,
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  const { error } = resetResult;
  if (error) {
    return { error: formatFriendlyAuthError(error.message) };
  }

  return {
    message:
      "If an account matches that address, a password reset link has been sent to your email.",
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please check your new password.",
    };
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  let user: any;
  let authError: any;
  try {
    supabase = await createClient();
    const userRes = await supabase.auth.getUser();
    user = userRes.data.user;
    authError = userRes.error;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  if (authError || !user) {
    return {
      error:
        "Your password reset link has expired or is invalid. Request a new reset link to continue.",
    };
  }

  let updateResult: Awaited<ReturnType<typeof supabase.auth.updateUser>>;
  try {
    updateResult = await supabase.auth.updateUser({
      password: parsed.data.password,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      error: formatFriendlyAuthError(msg),
    };
  }

  const { error } = updateResult;
  if (error) {
    return { error: formatFriendlyAuthError(error.message) };
  }

  safeRevalidateRootLayout();
  redirect(sanitizeRedirectPath("/sadhana", "/sadhana"));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  safeRevalidateRootLayout();
  redirect("/");
}
