import { describe, expect, it } from "vitest";
import {
  cleanNote,
  decideAccess,
  guessProvider,
  NOTE_MAX,
  parseEmailList,
  safeNext,
  shouldSendApprovedEmail,
  type AccessInput,
} from "./film-access-rules";

const base: AccessInput = {
  email: "friend@gmail.com",
  emailVerified: true,
  adminEmail: "clay@example.com",
  envEmails: new Set(),
  approvedEmails: new Set(),
};

describe("decideAccess", () => {
  it("lets the admin in and marks them admin", () => {
    expect(decideAccess({ ...base, email: "Clay@Example.com " })).toEqual({
      allowed: true,
      admin: true,
    });
  });

  it("lets an approved row in", () => {
    const r = decideAccess({
      ...base,
      approvedEmails: new Set(["friend@gmail.com"]),
    });
    expect(r).toEqual({ allowed: true, admin: false });
  });

  it("keeps out someone with no approved row (pending, denied or revoked)", () => {
    // Only approved emails are loaded, so revoked people are simply absent.
    expect(decideAccess(base).allowed).toBe(false);
  });

  it("lets the env list in", () => {
    const r = decideAccess({
      ...base,
      envEmails: parseEmailList(" Friend@Gmail.com , other@x.com"),
    });
    expect(r.allowed).toBe(true);
  });

  it("falls back to the env list and admin when the database is down", () => {
    const down = { ...base, approvedEmails: null };
    expect(decideAccess(down).allowed).toBe(false);
    expect(
      decideAccess({ ...down, envEmails: new Set(["friend@gmail.com"]) })
        .allowed
    ).toBe(true);
    expect(decideAccess({ ...down, email: "clay@example.com" }).admin).toBe(
      true
    );
  });

  it("never lets an unverified email in, even the admin's", () => {
    expect(
      decideAccess({
        ...base,
        email: "clay@example.com",
        emailVerified: false,
        approvedEmails: new Set(["clay@example.com"]),
      })
    ).toEqual({ allowed: false, admin: false });
  });

  it("has no admin when FILM_ADMIN_EMAIL is empty", () => {
    expect(decideAccess({ ...base, email: "", adminEmail: "" }).admin).toBe(
      false
    );
  });
});

describe("cleanNote", () => {
  it("treats blank as no note", () => {
    expect(cleanNote("   ")).toEqual({ note: null });
    expect(cleanNote(undefined)).toEqual({ note: null });
  });
  it("trims and keeps a short note", () => {
    expect(cleanNote("  we met in Denver ")).toEqual({
      note: "we met in Denver",
    });
  });
  it("rejects a note over the limit", () => {
    expect(cleanNote("x".repeat(NOTE_MAX + 1))).toHaveProperty("error");
    expect(cleanNote("x".repeat(NOTE_MAX))).toHaveProperty("note");
  });
});

describe("guessProvider", () => {
  it("uses the linked account when known", () => {
    expect(guessProvider(["apple"], "a@gmail.com")).toBe("apple");
    expect(guessProvider(["google"], "a@icloud.com")).toBe("google");
  });
  it("falls back to Apple's relay domain", () => {
    expect(guessProvider([], "x@privaterelay.appleid.com")).toBe("apple");
    expect(guessProvider([], "x@gmail.com")).toBe("google");
  });
});

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/photography/film/2026/01-01")).toBe(
      "/photography/film/2026/01-01"
    );
    expect(safeNext("/signin?next=%2Fx")).toBe("/signin?next=%2Fx");
  });
  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "https://evil.com",
    "evil.com",
    "",
    undefined,
    ["/a"],
  ])("rejects %j", (next) => {
    expect(safeNext(next)).toBe("/photography/film");
  });
});

describe("shouldSendApprovedEmail", () => {
  const req = { provider: "google" as const, requested_at: new Date() };
  it("emails pending and denied requesters", () => {
    expect(shouldSendApprovedEmail({ ...req, status: "pending" })).toBe(true);
    expect(shouldSendApprovedEmail({ ...req, status: "denied" })).toBe(true);
  });
  it("doesn't email a re-approved revoke or an already-approved row", () => {
    expect(shouldSendApprovedEmail({ ...req, status: "revoked" })).toBe(false);
    expect(shouldSendApprovedEmail({ ...req, status: "approved" })).toBe(false);
  });
  it("doesn't email manual or imported grants", () => {
    expect(
      shouldSendApprovedEmail({ status: "denied", provider: "manual", requested_at: null })
    ).toBe(false);
    expect(
      shouldSendApprovedEmail({ status: "pending", provider: "env_import", requested_at: null })
    ).toBe(false);
  });
});
