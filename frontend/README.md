# BDA Frontend v2

React 19 + TypeScript + Vite frontend for the native `/api/v2` contract. It uses generated OpenAPI types, Zod at dynamic research boundaries, TanStack Query, Zustand, React Flow, and Mol*.

Use Node.js 22.22 or newer in the 22.x line, or Node.js 24+. The locked router and API generator require newer Node releases than early 22.x installations.

```bash
npm ci
npm run generate:api
npm run dev
npm test
npm run lint
npm run build
```

`VITE_API_BASE` defaults to `/api/v2`. Authentication uses a session access token and an HttpOnly refresh cookie; uploads use browser SHA-256 plus presigned MinIO PUT. Resource edits use UUIDs, cursor pages, ETags, Problem Details, and SSE.

See [docs/FRONTEND_V2.md](../docs/FRONTEND_V2.md) for page contracts, state, authentication, upload, streaming, errors, and tests.

## BigoBio V3.1 visual system

BDA uses an editorial catalogue layout with the BigoBio molecular specimen as the entry image. The account entry, project catalogue, and guide introduce the motif at different scales. Work surfaces use paper white, ink blue, slate, and thin dividers. Action red marks the primary action and selected states. Dark mode uses a lighter red for focus and links. Scientific plots and structure viewers carry their own data palettes.

English display headings use Barlow Semi Condensed at weight 600. Body copy uses Inter, Chinese typography uses system CJK fonts, and short technical labels use IBM Plex Mono. The wordmark, B favicon, and two WebP sizes are supplied BigoBio V3.1 website assets. The specimen is a concept illustration and carries a caption outside the image. The Barlow font ships with its OFL file, and the Inter and IBM Plex Mono packages carry their OFL licenses.

The account entry uses a short, optional GSAP introduction. Pages use the browser's native scrolling, including at reduced motion. The conceptual imagery uses static WebP files and works without WebGL or a third-party CDN. The workbench is a client application, with a static branded entry when JavaScript is disabled. The layout and interaction decisions reference [Awwwards Web Design](https://github.com/owenisas/awwwards-web-design) and [Build Awwwards-Quality Sites](https://github.com/MengTo/Skills/blob/f8c8cb84e456ab9ee2b8f9af902d3307684b2499/agent-skills/web-design/build-awwwards-quality-sites/SKILL.md).
