import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";

/**
 * Sign-in for the private film rolls.
 *
 * No database: Better Auth runs in stateless mode, so the session lives
 * in an encrypted cookie. Anyone with a Google (or Apple) account can sign
 * in, but only emails on FILM_ALLOWED_EMAILS can see the rolls; that check
 * is in lib/film-access.ts.
 */

const socialProviders: BetterAuthOptions["socialProviders"] = {};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    prompt: "select_account",
  };
}

// Apple needs a paid Apple Developer account and a client secret (a JWT
// signed with your Apple key) that has to be regenerated every 6 months.
if (process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET) {
  socialProviders.apple = {
    clientId: process.env.APPLE_CLIENT_ID,
    clientSecret: process.env.APPLE_CLIENT_SECRET,
  };
}

export const enabledProviders = Object.keys(socialProviders) as Array<
  "google" | "apple"
>;

const THIRTY_DAYS = 60 * 60 * 24 * 30;

export const auth = betterAuth({
  socialProviders,
  session: {
    expiresIn: THIRTY_DAYS,
    cookieCache: { enabled: true, strategy: "jwe", maxAge: THIRTY_DAYS },
  },
  // Apple posts its callback from appleid.apple.com.
  trustedOrigins: socialProviders.apple ? ["https://appleid.apple.com"] : [],
  plugins: [nextCookies()],
});
