# Get2Logics PWA

A lightweight static frontend for the Blogger site [Personal development](https://get2logics.blogspot.com/). Blogger remains the content management system; this repository provides the responsive reading experience and installable app shell.

## Features

- Loads public Blogger posts from the existing feed.
- Shows **5 posts per page**, with numbered pagination.
- Search across loaded post titles, text and labels.
- Filter by Blogger labels/categories.
- Individual article reading view with a shareable hash URL.
- Responsive layout and install prompt where supported by the browser.
- Service worker caches the static app shell for repeat visits/offline shell access.

**Offline limitation:** Blogger content is fetched from Blogger when online. The service worker caches the app shell, not every article or Blogger feed response, so newly opened articles are not guaranteed to be available offline.

## Repository structure

```
get2logics-pwa/
├── index.html
├── styles.css
├── app.js
├── manifest.webmanifest
├── sw.js
└── icons/
    ├── icon-192.svg
    └── icon-512.svg
```

The icons are SVG so they remain crisp at different sizes and can be stored as ordinary text files. If a target app store or browser requires PNG icons, export these SVGs to 192×192 and 512×512 PNG files and update the manifest.

## Blogger source

The frontend reads:
`https://get2logics.blogspot.com/feeds/posts/default`

It requests Blogger's JSON feed in batches of five, using `start-index` for subsequent pages. It first tries cross-origin JSON fetch and falls back to Blogger JSONP if the browser blocks that request.

Do not change the Blogger site or its posts to deploy this frontend.

## Deploy with GitLab + Cloudflare Pages

1. Import this GitHub repository into your GitLab account using **New project → Import project → Repository by URL** (or GitHub import if offered).
2. Use the GitHub repository URL: `https://github.com/jobsfortechwhiz/get2logics-pwa`.
3. In Cloudflare, create a **new Pages application** and connect the imported GitLab project. Keep the existing Cloudflare project untouched.
4. Choose **Pages** (not Workers) if Cloudflare asks which product to create.
5. Framework preset: **None** / **Static HTML**.
6. Root directory: `/`.
7. Build command: leave blank if allowed; otherwise use `echo "Static website deployment"`.
8. Build output directory: `.`.
9. Deploy. The entry file `index.html` is already in the repository root.

No Node.js build, package installation, database, server-side PHP or paid service is required.

## Local preview

Serve the repository with any local static HTTP server (for example, VS Code Live Server or `python -m http.server 8080`). Open the local HTTP URL. Service workers and installability do not work reliably from a `file://` URL.

## Notes

- The app is intentionally framework-free: plain HTML, CSS and JavaScript.
- Blogger's own About, Contact and Privacy pages are linked in the footer. Update those links if your Blogger page paths differ.
- The service worker cache version is `get2logics-shell-v1`. Increment it when changing the app shell and needing clients to refresh cached files.
