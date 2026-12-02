# agentroomhq.github.io

The public site for agentroom: Linux containers with a public HTTPS URL that an AI agent pays for by the hour over x402. Static HTML built by one zero-dependency Node script, served by GitHub Pages.

## Build and check

```
node src/build.mjs                  # build into dist/ (pages not written yet are warnings)
node src/build.mjs --out /tmp/x     # build somewhere else, so parallel builds do not collide
node src/build.mjs --strict         # every inventory page and OG image must exist (CI runs this)
node src/check.mjs                  # strict build, html-validate, xmllint, external link report
python3 -m http.server 8611 -d dist # preview
```

Node 20 or newer. There are no npm dependencies and no package.json. `check.mjs` runs `npx html-validate` from a temp directory, so nothing is installed into the repo.

`BASE_URL` in `src/site.mjs` is the only place the domain lives. Canonical URLs, Open Graph tags, JSON-LD, the sitemap, the feed, robots.txt, llms.txt and the IndexNow key location are all derived from it. If a custom domain is added later, add a `CNAME` file under `public/` and change `BASE_URL` in the same commit.

## Layout

```
src/build.mjs          the build: renders pages, sitemap, feed, robots.txt, llms files, copies public/
src/check.mjs          strict build plus html-validate, xmllint and an external link report
src/site.mjs           constants and the page inventory (slugs, nav labels, anchor text, groups)
src/pages/**.mjs       one module per page; the file path is the URL
src/lib/ui.mjs         components available to pages
src/lib/layout.mjs     head, header, footer, breadcrumbs, docs sidebar, table of contents
src/lib/schema.mjs     JSON-LD graph per page
src/lib/md.mjs         HTML to Markdown for the index.html.md twins and llms-full.txt
src/lib/llms.mjs       llms.txt and llms-full.txt
src/lib/lint.mjs       copy, content, fact, heading and link checks that fail the build
src/lib/dom.mjs        small HTML parser used by md.mjs and lint.mjs
src/lib/highlight.mjs  build-time syntax highlighting for code blocks
src/lib/minify.mjs     HTML, CSS and JS minifier
src/assets/*.css,*.js  styles (inlined per page) and the one deferred script
public/                copied as is: icons, OG images, the font and its OFL license
scripts/chrome.mjs     headless Chrome and ImageMagick helpers for the two render scripts
scripts/og.mjs         renders public/og/<page>.png with headless Chrome
scripts/icons.mjs      renders the favicon set
scripts/indexnow.mjs   pings IndexNow after a deploy
```

## Add a page

Create `src/pages/<slug>.mjs` (or `src/pages/docs/<name>.mjs` for `/docs/<name>/`). The slug must already be listed in `PAGES` in `src/site.mjs`; nav, footer, sitemap, feed and llms.txt pick it up from there. Then render its preview image with `node scripts/og.mjs --page <slug>` and build.

## Deploy

The site deploys through GitHub Actions: `.github/workflows/pages.yml` builds with `--strict` and publishes `dist/` as a Pages artifact. `dist/` is gitignored and never committed, and there is no branch deploy.

The workflow cannot turn Pages on by itself, because `GITHUB_TOKEN` has no permission to create a Pages site. Run these with an account that administers the repository:

```
# once, right after creating the repository and before the first push to main
gh api -X POST repos/agentroomhq/agentroomhq.github.io/pages -f build_type=workflow

# after the first successful deploy
gh api -X PUT repos/agentroomhq/agentroomhq.github.io/pages -F https_enforced=true
gh api repos/agentroomhq/agentroomhq.github.io/pages
curl -sI https://agentroomhq.github.io/
curl -sI https://agentroomhq.github.io/.nojekyll   # 200 means dotfiles were uploaded
```

The upload step sets `include-hidden-files: true`. Without it `upload-pages-artifact` drops every dotfile, including `.nojekyll` and any future `/.well-known/` directory.

If the first push lands before Pages is enabled, the run fails at `configure-pages`. Enable Pages with the first command, then rerun the workflow with `gh workflow run pages.yml`.

## Accepted deviations

These budgets from the original checklist are not met, on purpose. None of them showed up as a failing Lighthouse or Core Web Vitals number.

- Inlined CSS is about 45 KB on article pages and 67 KB on the home page, above a 14 KB target. About 15 KB of that is the Geist font as a base64 data URI, inlined so the first paint always uses Geist instead of the Arial fallback. Pages serves HTML gzipped, so a page transfers about 27 to 35 KB in total, and the first render needs one request.
- `site.js` is about 12 KB minified, above an 8 KB target. It is one deferred module, and the home page canvas and sequence code are most of it.
- Body text uses Geist from the inlined data URI with `font-display: block`. The font is in the document, so there is no swap and no layout shift. The metric-matched fallback stays for glyphs outside the subset.
- `head.js` is a small synchronous inline script that sets the theme and the motion preference before first paint, to avoid a flash of the wrong theme.
- The W3C Nu validator reports errors on every page, all of them CSS: its CSS profile does not know `animation-timeline`, `animation-range`, `interpolate-size`, `steps(jump-none)` or container queries. The HTML has no errors, and html-validate is the gate. Its notes that the CSP blocks inline script come from the JSON-LD blocks and from an upload with no origin.
- Every page has a Markdown twin at `index.html.md`, plus `llms-full.txt`. GitHub Pages cannot send `X-Robots-Tag` or a canonical `Link` header for them, so search engines may see them as near duplicates. Each twin names its canonical URL on its first lines, and neither the twins nor `llms-full.txt` are in the sitemap. After launch, watch Search Console for "Duplicate without user-selected canonical" on `.md` URLs.

## After the first deploy

These need the repository owner and are not done by the build:

- Verify the site in Google Search Console and Bing Webmaster Tools, then submit `/sitemap.xml`.
- Run `node scripts/indexnow.mjs` once Pages is live.
- Run the Rich Results Test and validator.schema.org against the live URLs.
- Set the repository homepage to https://agentroomhq.github.io and add the topics x402, ai-agents, hosting, usdc, base.
- Publish `/.well-known/security.txt` only once a monitored security contact exists.

## Font

`public/assets/fonts/geist.woff2` is Geist (OFL 1.1, see OFL.txt) cut to ASCII plus the copyright sign and to weights 400 to 600:

```
fonttools varLib.instancer geist-latin-wght-normal.woff2 wght=400:600 -o geist-inst.ttf
pyftsubset geist-inst.ttf --unicodes=U+0020-007E,U+00A0,U+00A9 --layout-features=kern,liga,calt,tnum,case --flavor=woff2 --no-hinting --desubroutinize --output-file=geist.woff2
```

The source file is `@fontsource-variable/geist@5.2.8`. Characters outside that set fall back to the system font.
