import { z } from "zod";
import { carryForwardPolicySchema } from "@/lib/domain/sadhana";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Please enter a valid email address."));

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password cannot exceed 128 characters."),
});

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required.")
      .max(80, "Display name must be 80 characters or fewer."),
    email: emailSchema,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password cannot exceed 128 characters."),
    confirmPassword: z.string().optional(),
  })
  .refine((v) => !v.confirmPassword || v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const emailOnlySchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(128, "New password cannot exceed 128 characters."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

/**
 * Validates an IANA timezone string using the host ICU database.
 */
export function isValidIanaTimezone(timezone: string): boolean {
  if (!timezone || timezone.trim().length === 0) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export const onboardingSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required.")
      .max(80, "Display name must be 80 characters or fewer."),
    timezone: z
      .string()
      .trim()
      .refine(isValidIanaTimezone, "Please choose a valid IANA timezone."),
    dailyRoundTarget: z.coerce
      .number()
      .int("Target rounds must be a whole number.")
      .min(1, "Daily target must be at least 1 round.")
      .max(192, "Daily target cannot exceed 192 rounds."),
    carryForwardPolicy: carryForwardPolicySchema,
    maxCarryCap: z
      .union([z.literal(""), z.coerce.number().int().min(0).max(500)])
      .optional(),
  })
  .transform((val) => ({
    ...val,
    customCarryRule:
      val.carryForwardPolicy === "custom" && typeof val.maxCarryCap === "number"
        ? { max_carry_cap: val.maxCarryCap }
        : {},
  }));

const DUMMY_BASE = "https://smaran.local";

/**
 * Prevents open-redirect vulnerabilities on auth callbacks and login redirects.
 * Validates strictly that candidate paths are safe internal paths within the application.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/sadhana"
): string {
  if (!candidate || typeof candidate !== "string") return fallback;

  const trimmed = candidate.trim();
  if (!trimmed) return fallback;

  // 1. Must start with a single '/'
  if (!trimmed.startsWith("/")) return fallback;

  // 2. Reject protocol-relative or backslash-prefixed paths immediately
  if (
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("\\")
  ) {
    return fallback;
  }

  // 3. Reject any control characters, tabs, carriage returns, or newlines
  // WHATWG URL parser removes \t, \r, \n which can cause /\t/evil.com -> //evil.com
  if (/[\u0000-\u001F\u007F-\u009F\r\n\t]/.test(trimmed)) {
    return fallback;
  }

  // 4. Reject encoded control characters, backslashes, path traversal, or authority confusion (@, ;)
  if (
    trimmed.includes("..") ||
    trimmed.includes("@") ||
    trimmed.includes(";") ||
    /%([01][0-9a-f]|7f|5c|2e)/i.test(trimmed)
  ) {
    return fallback;
  }

  // 5. Parse with WHATWG URL parser using a fixed synthetic origin
  let parsed: URL;
  try {
    parsed = new URL(trimmed, DUMMY_BASE);
  } catch {
    return fallback;
  }

  // 6. Verify the resolved origin has not escaped to an external domain
  if (parsed.origin !== DUMMY_BASE) {
    return fallback;
  }

  // 7. Ensure no credentials (user:pass) or protocol manipulation
  if (parsed.username || parsed.password || parsed.protocol !== "https:") {
    return fallback;
  }

  // 8. The pathname must start with '/' and must not start with '//' or '/\'
  if (
    !parsed.pathname.startsWith("/") ||
    parsed.pathname.startsWith("//") ||
    parsed.pathname.startsWith("/\\")
  ) {
    return fallback;
  }

  // 9. Reconstruct the clean path from pathname + search + hash
  const sanitized = `${parsed.pathname}${parsed.search}${parsed.hash}`;

  // Double check the reconstructed string has no protocol-relative slashes
  if (sanitized.startsWith("//") || sanitized.startsWith("/\\")) {
    return fallback;
  }

  return sanitized;
}
