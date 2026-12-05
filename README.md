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
