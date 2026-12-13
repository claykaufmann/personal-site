# Personal Site  
This is my personal site, built with NextJS.

## Languages
- TypeScript for React/NextJS development
- Tailwind CSS / shadcn for styling

## Local development
Use the Node version in `.nvmrc`, then:

```sh
pnpm install
cp .env.example .env.local   # fill in Cloudinary keys etc.
pnpm dev
```

## How is the site deployed?
The site is hosted on Vercel, connected to this GitHub repo.

- **Production:** every push to `main` triggers a production deploy.
- **Previews:** every other branch (and each pull request) gets its own
  preview deployment with a unique URL, so changes can be checked before
  they are merged.

Environment variables (see `.env.example`) are set in the Vercel project
settings rather than committed to the repo.

## Photography
The photography page has two parts:

- **Selected** (`/photography/selected`): one public gallery of my favorite
  photos. It shows every image in the Cloudinary folder named in
  `portfolios/selected.json` (`"folder"`, currently `best`), sorted by file
  name. To add or remove a photo, add it to or remove it from that folder.
  To feature a film frame here, upload a regular (public) copy of the scan
  into that folder; don't move the original out of the film roll, since
  roll scans are private (see below).
- **Film** (`/photography/film`): the private, roll-by-roll timeline.

## Private film rolls
Everything under `/photography/film` needs a login. Visitors sign in with
Google (or Apple, if configured), and only emails listed in
`FILM_ALLOWED_EMAILS` can see the rolls. There is no database: the session
is an encrypted cookie ([Better Auth](https://better-auth.com) stateless mode).

**Setup**
1. Set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL`
   and `FILM_ALLOWED_EMAILS` in Vercel.
2. Google: create an OAuth client ID (type "Web application") in the Google
   Cloud console. Add `https://<your-domain>/api/auth/callback/google`
   (and `http://localhost:3000/api/auth/callback/google` for local dev) as an
   authorized redirect URI, then set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
3. Apple (optional): create a Services ID with Sign in with Apple, return URL
   `https://<your-domain>/api/auth/callback/apple`, and generate the client
   secret JWT from your key (it expires after at most 6 months). Note that
   people who pick "Hide my email" sign in with a relay address, which is
   what has to go on the allowlist.

To change who has access, edit `FILM_ALLOWED_EMAILS` and redeploy.

**Keeping the scans private.** Film scans are served through `/film-image/…`,
which checks the login and fetches from Cloudinary server-side. For that to
actually protect them, the scans must be Cloudinary "authenticated" assets
rather than public "upload" ones. After uploading a roll, run:

```sh
node --env-file=.env.local scripts/protect-film-images.mjs          # dry run
node --env-file=.env.local scripts/protect-film-images.mjs --apply
```

(Or upload with an upload preset whose delivery type is "authenticated".)
