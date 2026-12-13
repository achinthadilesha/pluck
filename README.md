# Pluck website

The website for the Pluck Chrome extension, at <https://achinthadilesha.github.io/pluck/>.
Built with Astro and Tailwind CSS. The extension's source code is kept in a separate private repository.

```sh
npm install
npm run dev      # http://localhost:4321/pluck/
npm run build    # writes dist/
```

- Page text: `src/data/site.ts`
- Legal wording: `src/legal/`
- Colours and fonts: `src/styles/theme.css`

Pushing to `main` publishes the site. The extension and the Chrome Web Store listing link to
`privacy.html`, so keep those file names.

## Second address: apps.dilesha.com/pluck

The same source is also served by Cloudflare at https://apps.dilesha.com/pluck/ (`wrangler.jsonc`,
security headers in `public/_headers`). Build it with `npm run build:cloudflare`. Pushing to
`main` updates both copies once Cloudflare is connected to this repository.

The GitHub Pages copy stays up, with the same addresses, until the store listing and the extension
point at the new one. Once `apps.dilesha.com/pluck` is live, change `site` in `astro.config.mjs`
to `https://apps.dilesha.com` so that both copies name it as the main address.
