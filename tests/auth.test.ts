import { beforeEach, describe, expect, test, vi } from "vitest";
import type { JWT } from "next-auth/jwt";

const outbox: { kind: string; to: string; secret: string }[] = [];
const put = (kind: string) => async (to: string, secret = "") => void outbox.push({ kind, to, secret });
let signedIn: { id: string; role: string } | undefined;

vi.mock("@/lib/mail", () => ({
  sendTwoFactorEmail: put("code"),
  sendPasswordResetEmail: put("reset"),
  sendVerificationEmail: put("verify"),
  sendAccountExistsEmail: put("exists"),
}));
vi.mock("@/auth", () => ({ signOut: vi.fn(), signIn: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/auth", () => ({ currentUser: async () => signedIn, currentRole: async () => signedIn?.role }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { db } = await import("@/lib/db");
const { register } = await import("@/actions/register");
const { newVerification } = await import("@/actions/new-verification");
const { reset } = await import("@/actions/reset");
const { newPassword } = await import("@/actions/new-password");
const { settings } = await import("@/actions/settings");
const { setRole } = await import("@/actions/admin");
const { verifyLogin } = await import("@/lib/verify-login");
const { refreshToken } = await import("@/lib/session-token");
const { takeAttempt } = await import("@/lib/attempts");

const PASSWORD = "correct horse 1";
const form = (email: string, password = PASSWORD) => ({ name: "Ann", email, password, passwordConfirmation: password });
const last = (kind: string) => outbox.filter((mail) => mail.kind === kind).at(-1)!.secret;

async function member(email: string) {
  await register(form(email));
  await newVerification(last("verify"));
  const user = await db.user.findUniqueOrThrow({ where: { email: email.toLowerCase() } });
  signedIn = { id: user.id, role: user.role };
  return user;
}
const login = (email: string, password = PASSWORD, code?: string) => verifyLogin({ email, password, code });

beforeEach(async () => {
  outbox.length = 0;
  signedIn = undefined;
  await db.attempt.deleteMany();
  await db.user.deleteMany();
});

describe("register and confirm", () => {
  test("a new account must confirm its email before it can sign in", async () => {
    await register(form("Ann@Example.com"));
    expect(await login("ann@example.com")).toEqual({ problem: "unverified" });
    expect(await newVerification(last("verify"))).toHaveProperty("success");
    expect(await login("ANN@example.com")).toHaveProperty("user");
  });

  test("a link works once and links are not stored in readable form", async () => {
    await register(form("ann@example.com"));
    const token = last("verify");
    expect(await db.verificationToken.count({ where: { token } })).toBe(0);
    const answers = [await newVerification(token), await newVerification(token)];
    expect(answers[0]).toHaveProperty("success");
    expect(answers[1]).toHaveProperty("error");
  });

  test("the answer does not show who has an account", async () => {
    await member("ann@example.com");
    const known = await register(form("ANN@example.com", "another password"));
    const unknown = await register(form("bob@example.com"));
    expect(known).toEqual(unknown);
    expect(outbox.some((mail) => mail.kind === "exists")).toBe(true);
    expect(await login("ann@example.com")).toHaveProperty("user");
  });

  test("a stranger who registers your address cannot keep a password on it", async () => {
    await register(form("ann@example.com", "strangers password"));
    await register(form("ann@example.com"));
    const annsLink = last("verify");
    await register(form("ann@example.com", "strangers password"));
    await newVerification(annsLink);
    expect(await login("ann@example.com")).toHaveProperty("user");
    expect(await login("ann@example.com", "strangers password")).toEqual({ problem: "invalid" });
  });

  test("an old link is refused", async () => {
    await register(form("ann@example.com"));
    await db.verificationToken.updateMany({ data: { expires: new Date(0) } });
    expect(await newVerification(last("verify"))).toHaveProperty("error");
  });
});

describe("sign in", () => {
  test("a wrong password sends no email and gives the same answer as an unknown address", async () => {
    const user = await member("ann@example.com");
    await db.user.update({ where: { id: user.id }, data: { isTwoFactorEnabled: true } });
    outbox.length = 0;
    expect(await login("ann@example.com", "wrong")).toEqual({ problem: "invalid" });
    expect(await login("nobody@example.com", "wrong")).toEqual({ problem: "invalid" });
    expect(outbox).toEqual([]);
  });

  test("the code is needed, works once, and is useless without the password", async () => {
    const user = await member("ann@example.com");
    await db.user.update({ where: { id: user.id }, data: { isTwoFactorEnabled: true } });
    expect(await login("ann@example.com")).toEqual({ problem: "code-sent" });
    const code = last("code");
    expect(await login("ann@example.com", "wrong", code)).toEqual({ problem: "invalid" });
    expect(await login("ann@example.com", PASSWORD, "000000")).toEqual({ problem: "wrong-code" });
    expect(await login("ann@example.com", PASSWORD, code)).toHaveProperty("user");
    expect(await login("ann@example.com", PASSWORD, code)).toEqual({ problem: "wrong-code" });
  });

  test("guessing stops after 10 attempts, also when they arrive together", async () => {
    await member("ann@example.com");
    const answers = await Promise.all(Array.from({ length: 14 }, () => login("ann@example.com", "wrong")));
    expect(answers.filter((answer) => "problem" in answer && answer.problem === "invalid")).toHaveLength(10);
    expect(await login("ann@example.com")).toEqual({ problem: "too-many" });
    await db.attempt.updateMany({ data: { resetAt: new Date(0) } });
    expect(await login("ann@example.com")).toHaveProperty("user");
  });
});

describe("password reset", () => {
  test("changes the password once and ends older sessions", async () => {
    const user = await member("ann@example.com");
    const token = (await refreshToken({} as JWT, user.id))!;
    expect(await refreshToken(token)).toMatchObject({ role: "USER" });

    await reset({ email: "Ann@example.com" });
    const values = { password: "a new password", passwordConfirmation: "a new password" };
    const answers = await Promise.all([newPassword(values, last("reset")), newPassword(values, last("reset"))]);
    expect(answers.filter((answer) => answer.success)).toHaveLength(1);
    expect(await login("ann@example.com", "a new password")).toHaveProperty("user");
    expect(await login("ann@example.com")).toEqual({ problem: "invalid" });
    expect(await refreshToken(token)).toBeNull();
  });

  test("gives the same answer for unknown addresses and limits emails", async () => {
    await member("ann@example.com");
    expect(await reset({ email: "ann@example.com" })).toEqual(await reset({ email: "nobody@example.com" }));
    for (let i = 0; i < 8; i++) await reset({ email: "ann@example.com" });
    expect(outbox.filter((mail) => mail.kind === "reset").length).toBeLessThanOrEqual(5);
  });
});

describe("settings", () => {
  test("nobody can change their role or other hidden fields", async () => {
    const user = await member("ann@example.com");
    await settings({ name: "New", role: "ADMIN", sessionVersion: 99, id: "x", emailVerified: null });
    expect(await db.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      name: "New",
      role: "USER",
      sessionVersion: 0,
      emailVerified: expect.any(Date),
    });
  });

  test("a password alone does not overwrite the saved one", async () => {
    await member("ann@example.com");
    await settings({ name: "Ann", password: "something else" });
    expect(await login("ann@example.com")).toHaveProperty("user");
  });

  test("email, password and two-step changes need the current password", async () => {
    await member("ann@example.com");
    for (const change of [
      { email: "new@example.com" },
      { isTwoFactorEnabled: true },
      { newPassword: "a new password", newPasswordConfirmation: "a new password" },
    ]) {
      expect(await settings({ name: "Ann", ...change })).toHaveProperty("error");
      expect(await settings({ name: "Ann", password: "wrong", ...change })).toHaveProperty("error");
    }
    expect(await login("ann@example.com")).toHaveProperty("user");
  });

  test("a new email counts after its link is opened", async () => {
    await member("ann@example.com");
    expect(await settings({ name: "Ann", email: "new@example.com", password: PASSWORD })).toHaveProperty("success");
    expect(await login("ann@example.com")).toHaveProperty("user");
    expect(await newVerification(last("verify"))).toHaveProperty("success");
    expect(await login("new@example.com")).toHaveProperty("user");
    expect(await login("ann@example.com")).toEqual({ problem: "invalid" });
  });

  test("a new password ends sessions and cancels a waiting email change", async () => {
    const user = await member("ann@example.com");
    const token = (await refreshToken({} as JWT, user.id))!;
    await settings({ name: "Ann", email: "thief@example.com", password: PASSWORD });
    const thiefsLink = last("verify");
    await settings({ name: "Ann", password: PASSWORD, newPassword: "a new password", newPasswordConfirmation: "a new password" });
    expect(await login("ann@example.com", "a new password")).toHaveProperty("user");
    expect(await refreshToken(token)).toBeNull();
    expect(await newVerification(thiefsLink)).toHaveProperty("error");
  });
});

describe("roles and sessions", () => {
  test("only an admin changes roles, and the last admin stays", async () => {
    const ann = await member("ann@example.com");
    const bob = await member("bob@example.com");
    expect(await setRole(bob.id, "ADMIN")).toHaveProperty("error");

    await db.user.update({ where: { id: ann.id }, data: { role: "ADMIN" } });
    signedIn = { id: ann.id, role: "ADMIN" };
    expect(await setRole(ann.id, "USER")).toHaveProperty("error");
    expect(await setRole(bob.id, "ADMIN")).toHaveProperty("success");
    expect(await setRole(ann.id, "USER")).toHaveProperty("success");
    expect(await setRole(bob.id, "OWNER" as never)).toHaveProperty("error");
  });

  test("a deleted account is signed out and a new role counts at once", async () => {
    const user = await member("ann@example.com");
    const token = (await refreshToken({} as JWT, user.id))!;
    await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
    expect(await refreshToken(token)).toMatchObject({ role: "ADMIN" });
    await db.user.delete({ where: { id: user.id } });
    expect(await refreshToken(token)).toBeNull();
  });

  test("attempts are counted correctly when they arrive together", async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => takeAttempt("x", 5, 1)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });
});
