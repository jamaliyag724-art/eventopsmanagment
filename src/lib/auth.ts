import { managedModeEnabled } from "./managed-access";
import { deliver, providerFlags } from "./notifications.server";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { organization } from "better-auth/plugins";
import { getPrisma } from "@/lib/db";
import { organizationAccess, organizationRoles } from "@/lib/permissions";

function getAuthBaseUrl(): string {
  const configuredUrl = process.env["BETTER_AUTH_URL"];

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, "");
  }

  const vercelUrl = process.env["VERCEL_URL"];

  if (vercelUrl) {
    return `https://${vercelUrl}`;
  }

  return "http://localhost:8080";
}

function getAuthSecret(): string {
  const secret = process.env["BETTER_AUTH_SECRET"];

  if (!secret || secret.length < 32) {
    throw new Error(
      "BETTER_AUTH_SECRET must be configured and contain at least 32 characters. Generate one with: openssl rand -base64 32",
    );
  }

  return secret;
}

function getTrustedOrigins(baseURL: string): string[] {
  const trustedOrigins = new Set<string>([baseURL]);

  // Local development origins. The app is currently served on port 8080.
  // Keep 5173 as an allowed origin too in case the Vite dev server is used directly.
  if (process.env["NODE_ENV"] !== "production") {
    trustedOrigins.add("http://localhost:8080");
    trustedOrigins.add("http://127.0.0.1:8080");
    trustedOrigins.add("http://localhost:5173");
    trustedOrigins.add("http://127.0.0.1:5173");
  }

  const vercelUrl = process.env["VERCEL_URL"];

  if (vercelUrl) {
    trustedOrigins.add(`https://${vercelUrl}`);
  }

  return [...trustedOrigins];
}

function createUtsavAuth() {
  const baseURL = getAuthBaseUrl();

  const flags = providerFlags();
  if (flags.verify && !flags.mail)
    throw new Error("Email verification requires a configured sender.");
  return betterAuth({
    socialProviders: flags.google
      ? {
          google: {
            clientId: process.env["GOOGLE_CLIENT_ID"]!,
            clientSecret: process.env["GOOGLE_CLIENT_SECRET"]!,
          },
        }
      : {},
    account: { accountLinking: { enabled: false } },
    ...(flags.mail
      ? {
          emailVerification: {
            sendOnSignUp: flags.verify,
            sendOnSignIn: flags.verify,
            autoSignInAfterVerification: false,
            expiresIn: 3600,
            sendVerificationEmail: async ({ user, url }) => {
              await deliver(
                user.email,
                "Verify your Utsav email",
                "Confirm your email within one hour. After verification, sign in to continue.\n\n" +
                  url +
                  "\n\nIgnore this if you didn't request it.",
              );
            },
          },
        }
      : {}),
    appName: "Utsav",
    baseURL,
    basePath: "/api/auth",
    secret: getAuthSecret(),
    database: prismaAdapter(getPrisma(), { provider: "postgresql" }),
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await getPrisma().user.findUnique({
              where: { id: session.userId },
              select: { disabledAt: true },
            });
            if (!user || user.disabledAt) return false;
            return { data: session };
          },
        },
      },
    },
    trustedOrigins: getTrustedOrigins(baseURL),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: flags.verify,
      resetPasswordTokenExpiresIn: 900,
      revokeSessionsOnPasswordReset: true,
      ...(flags.mail
        ? {
            sendResetPassword: async ({ user, url }) => {
              try {
                await deliver(
                  user.email,
                  "Reset your Utsav password",
                  "This single-use link expires in 15 minutes.\n\n" +
                    url +
                    "\n\nIgnore this email if you did not request a reset.",
                );
              } catch {
                console.warn("Password recovery email was not delivered.");
              }
            },
            onPasswordReset: async ({ user }) => {
              await deliver(
                user.email,
                "Utsav password changed",
                "Your password was reset. Sign in again on your devices. If you did not request this change, contact Utsav support immediately.",
              ).catch(() => console.warn("Password change notification failed."));
            },
          }
        : {}),
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: {
        enabled: false,
      },
    },

    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/request-password-reset": { window: 300, max: 4 },
        "/send-verification-email": { window: 300, max: 4 },
        "/reset-password": { window: 300, max: 6 },
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 300, max: 5 },
        "/change-password": { window: 60, max: 5 },
      },
    },
    plugins: [
      organization({
        ac: organizationAccess,
        roles: organizationRoles,
        allowUserToCreateOrganization: () => !managedModeEnabled(),
      }),
      // Keep this last: Better Auth delegates cookie writes to TanStack Start.
      tanstackStartCookies(),
    ],
  });
}

// Keep the concrete Better Auth type (including Organization plugin session
// fields) instead of widening it to ReturnType<typeof betterAuth>.
type UtsavAuth = ReturnType<typeof createUtsavAuth>;
let authInstance: UtsavAuth | undefined;

export function getAuth(): UtsavAuth {
  if (!authInstance) {
    authInstance = createUtsavAuth();
  }

  return authInstance;
}
