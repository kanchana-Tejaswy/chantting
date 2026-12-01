"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import {
  requestPasswordResetAction,
  resendVerificationAction,
  signInWithPasswordAction,
  signUpWithPasswordAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";
import { LotusEmblem } from "@/components/sacred/ornaments";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormField, Input, PasswordInput } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n/context";

export type AuthMode = "signin" | "signup" | "forgot";

const INITIAL_STATE: AuthActionState = {};

function GoogleMark() {
  return (
    <svg
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPanel({
  nextPath,
  callbackError,
  initialMode = "signin",
}: {
  nextPath: string;
  callbackError?: string;
  initialMode?: AuthMode;
}) {
  const { t, language } = useTranslation();
  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [googlePending, setGooglePending] = React.useState(false);
  const [oauthError, setOauthError] = React.useState<string | undefined>(
    undefined
  );

  // Controlled fields prevent React 19 form resets from clearing user input on errors
  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  // Track if user explicitly acknowledged or modified verification state
  const [userDismissedVerification, setUserDismissedVerification] = React.useState(false);

  const [signInState, signInAction, signInPending] = React.useActionState(
    signInWithPasswordAction,
    INITIAL_STATE
  );
  const [signUpState, signUpAction, signUpPending] = React.useActionState(
    signUpWithPasswordAction,
    INITIAL_STATE
  );
  const [forgotState, forgotAction, forgotPending] = React.useActionState(
    requestPasswordResetAction,
    INITIAL_STATE
  );
  const [resendState, resendAction, resendPending] = React.useActionState(
    resendVerificationAction,
    INITIAL_STATE
  );

  const isAnyPending =
    signInPending ||
    signUpPending ||
    forgotPending ||
    resendPending ||
    googlePending;

  // Seamless URL synchronization without page reload
  const switchMode = React.useCallback(
    (nextMode: AuthMode) => {
      if (isAnyPending) return;
      setMode(nextMode);
      setOauthError(undefined);
      if (typeof window !== "undefined") {
        try {
          const url = new URL(window.location.href);
          if (nextMode === "signin") {
            url.searchParams.delete("mode");
          } else {
            url.searchParams.set("mode", nextMode);
          }
          window.history.replaceState(null, "", url.toString());
        } catch {
          // Non-blocking in test / restricted environments
        }

        // Accessibility: smooth focus management for keyboard and screen-reader users
        setTimeout(() => {
          if (nextMode === "signin") {
            document.getElementById("signin-email")?.focus();
          } else if (nextMode === "signup") {
            document.getElementById("signup-name")?.focus();
          } else if (nextMode === "forgot") {
            document.getElementById("forgot-email")?.focus();
          }
        }, 30);
      }
    },
    [isAnyPending]
  );

  async function handleGoogleSignIn() {
    if (isAnyPending) return;
    setOauthError(undefined);
    setGooglePending(true);

    try {
      const supabase = createClient();
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (error) {
        const normalized = error.message.toLowerCase();
        setOauthError(
          normalized.includes("provider is not enabled")
            ? "Google sign-in is not yet enabled on this server. Please continue with email and password."
            : error.message
        );
        setGooglePending(false);
      }
    } catch {
      setOauthError(
        "Unable to connect to Google right now. Please try again or sign in with email."
      );
      setGooglePending(false);
    }
  }

  // Strictly isolate errors and messages per authentication tab to prevent cross-mode pollution
  const activeError = React.useMemo(() => {
    if (oauthError) return oauthError;
    if (mode === "signin") {
      return signInState.error ?? callbackError;
    }
    if (mode === "signup") {
      return signUpState.error;
    }
    if (mode === "forgot") {
      return forgotState.error;
    }
    return undefined;
  }, [mode, oauthError, signInState.error, callbackError, signUpState.error, forgotState.error]);

  const activeMessage = React.useMemo(() => {
    if (mode === "signin") {
      return signInState.message;
    }
    if (mode === "signup") {
      return signUpState.message;
    }
    if (mode === "forgot") {
      return forgotState.message;
    }
    return undefined;
  }, [mode, signInState.message, signUpState.message, forgotState.message]);

  const isSignUpVerificationActive =
    mode === "signup" &&
    signUpState.needsEmailVerification &&
    !userDismissedVerification;

  const resolvedVerificationEmail =
    signUpState.pendingEmail ||
    signInState.pendingEmail ||
    email.trim() ||
    "your email";

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <div className="w-full max-w-[440px] animate-ks-login-panel">
      <Card
        surface="elevated"
        className="border-[#D4B475]/50 bg-[#FBF7EE]/94 text-[#2B1F15] backdrop-blur-md shadow-[0_24px_60px_-16px_rgba(20,12,6,0.48)]"
      >
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[#D4B475]/40 bg-[#2B1F15] text-[#E5BF73] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/branding/smaran-main-logo.jpg"
                alt="SMARAN Logo"
                className="size-full object-cover rounded-[9px]"
              />
            </span>
            <div>
              <CardTitle className="font-display text-2xl tracking-[-0.015em] text-[#2B1F15]">
                {mode === "signin"
                  ? t("auth.signInTitle", "Sign in to SMARAN")
                  : mode === "signup"
                    ? isSignUpVerificationActive
                      ? t("auth.verifyEmailTitle", "Verify your email")
                      : t("auth.signUpTitle", "Create your SMARAN account")
                    : t("auth.forgotTitle", "Reset your password")}
              </CardTitle>
              <CardDescription className="text-[#5F4D3D]">
                {mode === "signin"
                  ? t("auth.signInSub", "Enter your email to continue your daily sacred chanting.")
                  : mode === "signup"
                    ? isSignUpVerificationActive
                      ? t("auth.verifyEmailSub", "Your devotional account was created successfully.")
                      : t("auth.signUpSub", "Establish a personal, quiet sanctuary for Japa and devotion.")
                    : t("auth.forgotSub", "Enter your email to receive a password reset link.")}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Mode Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Authentication method"
            className="grid grid-cols-3 gap-1 rounded-[12px] border border-[#D9C7AA] bg-[#F2E9D8]/85 p-1"
          >
            {(
              [
                { id: "signin", label: t("auth.tabSignIn", "Sign in") },
                { id: "signup", label: t("auth.tabSignUp", "Sign up") },
                { id: "forgot", label: t("auth.tabForgot", "Reset") },
              ] as const
            ).map((tab) => {
              const selected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`auth-tab-${tab.id}`}
                  type="button"
                  suppressHydrationWarning
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`auth-panel-${tab.id}`}
                  disabled={isAnyPending}
                  onClick={() => switchMode(tab.id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      const next =
                        tab.id === "signin"
                          ? "signup"
                          : tab.id === "signup"
                            ? "forgot"
                            : "signin";
                      switchMode(next);
                      document.getElementById(`auth-tab-${next}`)?.focus();
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      const prev =
                        tab.id === "forgot"
                          ? "signup"
                          : tab.id === "signup"
                            ? "signin"
                            : "forgot";
                      switchMode(prev);
                      document.getElementById(`auth-tab-${prev}`)?.focus();
                    }
                  }}
                  className={cn(
                    "min-h-10 cursor-pointer rounded-[8px] px-2 text-xs font-medium transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm",
                    selected
                      ? "bg-[#FFFDF8] text-[#2B1F15] shadow-sacred-sm font-semibold"
                      : "text-[#635040] hover:text-[#2B1F15] hover:bg-[#FFFDF8]/50"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Form-level active error alert */}
          {activeError && !isSignUpVerificationActive && (
            <div
              role="alert"
              className="rounded-[10px] border border-kumkum/30 bg-kumkum-wash px-3.5 py-2.5 text-xs leading-relaxed text-kumkum"
            >
              {activeError}
            </div>
          )}

          {/* Form-level active status message */}
          {activeMessage && !isSignUpVerificationActive && (
            <div
              role="status"
              className="rounded-[10px] border border-[#2F5D46]/30 bg-[#EBF3EC] px-3.5 py-2.5 text-xs leading-relaxed text-[#224735]"
            >
              {activeMessage}
            </div>
          )}

          {/* Google OAuth Button & Separator (Sign in & Sign up) */}
          {mode !== "forgot" && !isSignUpVerificationActive && (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                loading={googlePending}
                disabled={isAnyPending}
                onClick={handleGoogleSignIn}
                className="w-full border-[#CEB893] bg-[#FFFDF8] text-[#2B1F15] hover:border-[#B89864] hover:bg-[#F6EDE0]"
              >
                {!googlePending && <GoogleMark />}
                {t("auth.continueWithGoogle", "Continue with Google")}
              </Button>

              <div className="relative flex items-center py-0.5">
                <div className="grow border-t border-[#DFCFB4]" />
                <span className="mx-3 shrink-0 text-[11px] font-medium tracking-[0.06em] uppercase text-[#76624F]">
                  {t("auth.orDivider", "or continue with email")}
                </span>
                <div className="grow border-t border-[#DFCFB4]" />
              </div>
            </>
          )}

          {/* SIGN IN FORM */}
          {mode === "signin" && (
            <div id="auth-panel-signin" role="tabpanel" aria-labelledby="auth-tab-signin" className="space-y-4">
              {signInState.needsEmailVerification && (
                <div className="rounded-[10px] border border-amber-600/30 bg-amber-50/90 p-3 text-xs leading-relaxed text-amber-900 space-y-2">
                  <p className="font-medium text-[#2B1F15]">
                    Your email address is not confirmed yet.
                  </p>
                  <p className="text-[11px] text-[#5F4D3D]">
                    Check your inbox or click below to receive a new verification link.
                  </p>
                  <form action={resendAction} className="pt-1">
                    <input type="hidden" name="email" value={signInState.pendingEmail || email} />
                    <input type="hidden" name="next" value={nextPath} />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      loading={resendPending}
                      disabled={isAnyPending}
                      className="w-full border-amber-300 bg-white text-amber-950 hover:bg-amber-100/60"
                    >
                      {t("auth.btnResendVerification", "Resend verification email")}
                    </Button>
                  </form>
                  {resendState.message && (
                    <p className="text-[11px] font-medium text-[#2F5D46]">{resendState.message}</p>
                  )}
                  {resendState.error && (
                    <p className="text-[11px] font-medium text-kumkum">{resendState.error}</p>
                  )}
                </div>
              )}

              <form action={signInAction} className="space-y-4">
                <input type="hidden" name="next" value={nextPath} />
                <input type="hidden" name="language" value={language} />

                <FormField id="signin-email" label={t("auth.emailLabel", "Email")} required>
                  <Input
                    id="signin-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder={t("auth.emailPlaceholder", "you@example.org")}
                    className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                  />
                </FormField>

                <FormField id="signin-password" label={t("auth.passwordLabel", "Password")} required>
                  <PasswordInput
                    id="signin-password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder={t("auth.passwordPlaceholder", "Enter your password")}
                    className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                  />
                </FormField>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    suppressHydrationWarning
                    disabled={isAnyPending}
                    onClick={() => switchMode("signup")}
                    className="cursor-pointer font-medium text-[#5F4D3D] transition-colors hover:text-[#2B1F15] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("auth.newHereLink", "New here? Create account")}
                  </button>
                  <button
                    type="button"
                    suppressHydrationWarning
                    disabled={isAnyPending}
                    onClick={() => switchMode("forgot")}
                    className="cursor-pointer font-medium text-[#9A5B25] underline underline-offset-2 transition-colors hover:text-[#7A4417] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("auth.forgotPasswordLink", "Forgot password?")}
                  </button>
                </div>

                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  loading={signInPending}
                  disabled={isAnyPending}
                  className="w-full font-semibold text-[#24170D]"
                >
                  {signInPending ? t("auth.signingIn", "Signing in...") : t("auth.btnSignIn", "Sign in")}
                </Button>
              </form>
            </div>
          )}

          {/* SIGN UP FORM / VERIFICATION CARD */}
          {mode === "signup" && (
            <div id="auth-panel-signup" role="tabpanel" aria-labelledby="auth-tab-signup">
              {isSignUpVerificationActive ? (
                /* Dedicated Email Verification Card */
                <div className="space-y-4 py-1 text-center animate-ks-fade-in">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-[#D4B475]/60 bg-[#2B1F15] text-[#E5BF73] shadow-sm">
                    <Mail size={22} />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-[#2B1F15]">
                      {t("auth.checkInboxHeading", "Confirm your email address")}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5F4D3D]">
                      {t("auth.sentLinkTo", "We sent a confirmation link to")}
                    </p>
                    <div className="inline-block rounded-md border border-[#D8C6A8] bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-semibold text-[#2B1F15]">
                      {resolvedVerificationEmail}
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-[#D8C6A8]/80 bg-[#F6EDE0]/75 p-3 text-left text-xs leading-relaxed text-[#5F4D3D] space-y-1.5">
                    <p className="font-medium text-[#2B1F15]">Next steps:</p>
                    <ul className="list-inside list-disc space-y-1 text-[11px] sm:text-xs text-[#5F4D3D]">
                      <li>Open your email inbox and click the confirmation link.</li>
                      <li>Check your spam or promotions folder if you don&apos;t see it within a minute.</li>
                      <li>Once confirmed, you will be automatically redirected to continue your setup.</li>
                    </ul>
                  </div>

                  {resendState.error && (
                    <div
                      role="alert"
                      className="rounded-[10px] border border-kumkum/30 bg-kumkum-wash px-3 py-2 text-left text-xs text-kumkum"
                    >
                      {resendState.error}
                    </div>
                  )}

                  {resendState.message && (
                    <div
                      role="status"
                      className="rounded-[10px] border border-[#2F5D46]/30 bg-[#EBF3EC] px-3 py-2 text-left text-xs text-[#224735]"
                    >
                      {resendState.message}
                    </div>
                  )}

                  <form action={resendAction} className="pt-1">
                    <input type="hidden" name="email" value={resolvedVerificationEmail} />
                    <input type="hidden" name="next" value={nextPath} />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      loading={resendPending}
                      disabled={isAnyPending}
                      className="w-full border-[#CEB893] bg-[#FFFDF8] text-[#2B1F15] hover:bg-[#F6EDE0]"
                    >
                      {t("auth.btnResendVerification", "Resend verification email")}
                    </Button>
                  </form>

                  <div className="flex flex-col gap-2 pt-2">
                    <Button
                      type="button"
                      variant="gold"
                      size="lg"
                      onClick={() => switchMode("signin")}
                      className="w-full font-semibold text-[#24170D]"
                    >
                      {t("auth.btnSignIn", "Sign in")}
                    </Button>

                    <button
                      type="button"
                      onClick={() => setUserDismissedVerification(true)}
                      className="cursor-pointer text-xs text-[#76624F] underline underline-offset-2 hover:text-[#2B1F15]"
                    >
                      {t("auth.useDifferentEmail", "Edit registration or use a different email")}
                    </button>
                  </div>
                </div>
              ) : (
                /* Standard Sign Up Inputs */
                <form action={signUpAction} className="space-y-4">
                  <input type="hidden" name="next" value={nextPath} />
                  <input type="hidden" name="language" value={language} />

                  <FormField
                    id="signup-name"
                    label={t("auth.displayNameLabel", "Display name")}
                    hint={t("auth.displayNameHint", "Shown on your dashboard; never shared publicly by default.")}
                    required
                  >
                    <Input
                      id="signup-name"
                      name="displayName"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                      maxLength={80}
                      placeholder={t("auth.displayNamePlaceholder", "Your devotional name")}
                      className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                    />
                  </FormField>

                  <FormField id="signup-email" label={t("auth.emailLabel", "Email")} required>
                    <Input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder={t("auth.emailPlaceholder", "you@example.org")}
                      className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                    />
                  </FormField>

                  <FormField
                    id="signup-password"
                    label={t("auth.passwordLabel", "Password")}
                    hint="At least 8 characters. Use the eye icon to verify."
                    required
                  >
                    <PasswordInput
                      id="signup-password"
                      name="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      maxLength={128}
                      placeholder={t("auth.passwordPlaceholder", "At least 8 characters")}
                      className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                    />
                  </FormField>

                  <FormField
                    id="signup-confirm-password"
                    label={t("auth.confirmPasswordLabel", "Confirm password")}
                    required
                  >
                    <div className="space-y-1">
                      <PasswordInput
                        id="signup-confirm-password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        maxLength={128}
                        placeholder={t("auth.confirmPasswordPlaceholder", "Re-enter your password")}
                        className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                      />
                      {passwordsMatch && (
                        <p className="flex items-center gap-1 text-[11px] font-medium text-[#2F5D46]">
                          <CheckCircle2 size={12} strokeWidth={2.2} />
                          {t("auth.passwordsMatch", "Passwords match")}
                        </p>
                      )}
                      {passwordsMismatch && (
                        <p className="text-[11px] font-medium text-amber-800">
                          {t("auth.passwordsMismatch", "Passwords do not match yet")}
                        </p>
                      )}
                    </div>
                  </FormField>

                  <Button
                    type="submit"
                    variant="gold"
                    size="lg"
                    loading={signUpPending}
                    disabled={isAnyPending}
                    className="w-full font-semibold text-[#24170D]"
                  >
                    {signUpPending ? t("auth.signingUp", "Creating account...") : t("auth.btnSignUp", "Create account")}
                  </Button>

                  <div className="flex items-center justify-center pt-1 text-xs">
                    <span className="text-[#635040]">{t("auth.alreadyHaveAccountText", "Already have an account?")}</span>{" "}
                    <button
                      type="button"
                      suppressHydrationWarning
                      disabled={isAnyPending}
                      onClick={() => switchMode("signin")}
                      className="ml-1 cursor-pointer font-semibold text-[#2B1F15] underline underline-offset-2 transition-colors hover:text-[#9A5B25] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t("auth.btnSignIn", "Sign in")}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* FORGOT PASSWORD FORM */}
          {mode === "forgot" && (
            <div id="auth-panel-forgot" role="tabpanel" aria-labelledby="auth-tab-forgot" className="space-y-4">
              <form action={forgotAction} className="space-y-4">
                <FormField
                  id="forgot-email"
                  label={t("auth.emailLabel", "Account email")}
                  hint="We will send a password recovery link to your email."
                  required
                >
                  <Input
                    id="forgot-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder={t("auth.emailPlaceholder", "you@example.org")}
                    className="border-[#D8C6A8] bg-[#FFFDF8] text-[#2B1F15] placeholder:text-[#8E7A66]"
                  />
                </FormField>

                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  loading={forgotPending}
                  disabled={isAnyPending}
                  className="w-full font-semibold text-[#24170D]"
                >
                  {forgotPending ? t("auth.sendingReset", "Sending reset link...") : t("auth.btnSendReset", "Send reset link")}
                </Button>

                <div className="flex items-center justify-center pt-1 text-xs">
                  <span className="text-[#635040]">{t("auth.rememberPasswordText", "Remember your password?")}</span>{" "}
                  <button
                    type="button"
                    suppressHydrationWarning
                    disabled={isAnyPending}
                    onClick={() => switchMode("signin")}
                    className="ml-1 cursor-pointer font-semibold text-[#2B1F15] underline underline-offset-2 transition-colors hover:text-[#9A5B25] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("auth.btnSignIn", "Sign in")}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Privacy Sanctuary Guarantee */}
          <div className="flex items-start gap-2 border-t border-[#DFCFB4] pt-3.5 text-xs leading-relaxed text-[#5F4D3D]">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-[#2E5D47]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p>
              Private chanting records stay personal by default.{" "}
              <Link
                href="/"
                className="font-medium text-[#2B1F15] underline underline-offset-2 hover:text-[#9A5B25]"
              >
                Return to Sanctum
              </Link>
              .
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
