# Auth Toolkit (hardened)

Sign-in for Next.js apps: register, confirm the email, log in, codes by email
(two factor), password reset, account settings and an admin page for roles.

**Stack:** Next.js 16, React 19, TypeScript, Auth.js 5, PostgreSQL, Prisma,
Tailwind CSS.

## What was fixed

| Problem | Now |
| --- | --- |
| Every user could make themselves an admin on the settings page | Only an admin changes roles, and the last admin must stay |
| The settings action saved any field the browser sent | Only checked fields are saved |
| Saving settings crashed: it called a function that does not exist | It works, and the page shows the result |
| The two factor code could be guessed without limit, even without the password | The password is checked first; 10 attempts in 15 minutes, counted in the database |
| Two factor and confirmation emails were sent to anybody who typed an address | Emails need the right password and are limited to 5 an hour |
| Next.js 15.2.0 has a known hole that skips the sign-in check | Next.js 16, and pages check the session a second time |
| A stranger could register your address first and keep their password on it | Your link always sets your own password |
| Changing the email never worked: the link said "User not registered" | It works after opening the link at the new address |
| Changing email, password or two factor did not need the current password | It does |
| Old sessions stayed open after a password reset or a deleted account | They end at once |
| Filling only "password" in the settings replaced the saved one with plain text, locking you out | Fixed |
| Links were stored in readable form, and mail scanners could use them up | Stored as hashes, and a button confirms |
| `Ann@x.com` and `ann@x.com` were two accounts | One account |
| Messages showed which addresses have an account | The same answer for all |
| A failed email looked like a success | It is reported |
| A wrong code cleared the form | You can type the code again |
| No database migration, example settings or tests | All included, 18 tests |

## Run it

You need Node 20.9 or newer.

```sh
npm install
cp .env.example .env
npx auth secret --raw     # put the result in .env as AUTH_SECRET
npm run db:local          # a local PostgreSQL; prints the DATABASE_URL for .env
npm run dev               # in a second terminal, http://localhost:3000
```

With your own PostgreSQL, run `npm run db:deploy` instead of `db:local`.

Without an email key, emails are printed in the terminal. After you have
registered and confirmed your address, make yourself the first admin:

```sh
npm run make-admin -- you@example.com
```

## Checks

`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`

The tests use a real PostgreSQL in memory.

## Limits

- Not run: sign-in with Google or GitHub, and real emails through Resend.
- Somebody who knows your address can use up its 10 attempts and block your
  password sign-in for 15 minutes. A password reset lifts the block.
- The database is asked for the user on every request. That is what makes a
  removed role or account count at once.
- The admin page shows the first 100 users.

## License

MIT, see [LICENSE](LICENSE). Based on
[AuthV5-Toolkit](https://github.com/RicardoGEsteves/AuthV5-Toolkit).
