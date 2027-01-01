# Draftloom (v1.0.0)

**Draftloom** is a 100% free, offline-first desktop studio for UI/UX research, whiteboarding, design, prototyping, handoff, static websites, and local MCP inspection — built with free, open-source libraries only. **Zero paywalls, zero subscriptions, zero limits on files, folders, pages, or version history.**

---

## Completed Phases (1–10)

1. **Workspace, Folders & Installer:** `Workspace > Folders (up to 10 color-coded levels) > Files (design | whiteboard | prototype) > Pages > Sections > Frames > Layers`, Blank default vs optional Full UX process (7 subfolders), Drafts, Starred, Trash, drag-and-drop, right-click menus, breadcrumbs, persistent open-file tabs, `.draftloom` ZIP backups, crash recovery, `Ctrl/Cmd+K` search, guided tour, **assisted NSIS `.exe` installer** (directory picker) + macOS `.dmg` config.
2. **Home Redesign & 6 WCAG AA Themes:** Single `Ctrl+K` search, compact folder chips, collapsed sidebar tree, real-canvas thumbnails, quick actions, 6 themes (`Light`, `Dark`, `Midnight`, `Warm`, `High contrast`, `Follow system`), custom accent color, density, corner radius, font size, live preview, JSON export/import, **Pro mode switch in Settings**.
3. **Design Editor (`react-konva`):** Unlimited pages/sections/frames/layers, `rbush` viewport culling (1,500+ layers tested), `@tanstack/react-virtual` layers tree, Figma-style shortcuts (`V, H, F, S, R, O, L, A, P, T`, `Alt` measure, `Shift+Arrows` nudge, `Shift+A` auto layout, `Ctrl+G`, `Ctrl+Alt+K`), multi-select & Tidy Up, auto layout, constraints, layout grids, components/instances, multi-mode variables (JSON import/export), cross-file shared libraries, sanitized SVG & image import, Developer Handoff (CSS/Tailwind/tokens), PNG (`1x`/`2x`/`3x`), SVG & PDF exports.
4. **Prototyping & Presentation Mode:** `click`/`hover`/`delay` triggers, `instant`/`fade`/`slide`/`smart-animate` transitions, overlays & back history, interactive component variant swaps, prototype variables & `if/else` conditionals, canvas wires, neutral device-frame player, hotspots, live Variable Debugger.
5. **Research Board & Case Study PDF:** Infinite whiteboard, sticky notes, **7 templates** (persona, journey map, empathy map, competitor analysis, user flow, moodboard, retrospective), dot voting, session timer, threaded comments, affinity clustering, interview notes, insights linked to design screens (`AI assumption — verify` badges), **Case Study Builder portfolio PDF export**.
6. **Design Systems Library & Credits:** 8 systems (Calm Studio original using Inter + Lucide + patterns from `shadcn-ui/ui`, `material-components/material-web`, `microsoft/fluentui`, `carbon-design-system/carbon`, `primer/react`, `ant-design/ant-design`, `lucide-icons/lucide`) × **10 editable components** × **9 style presets**, one shared W3C DTCG token format, JSON export, Credits & Licenses page.
7. **Offline Accessibility Audit & Opt-In Free-Tier Gemini Engine:** Deterministic **WCAG AA contrast + 44px touch-target audit** inside `Inspect` (100% offline with 1-click color fixes), plus `electron/main/services/gemini.ts` BYOK free-tier client encrypted via OS `safeStorage` (never auto-called; stops with a clear message on `429`/quota exhaustion — never switches to paid usage).
8. **Optional Supabase Schema & RLS (Needs Internet — Free Tier Only):** Full Postgres schema + strict Row Level Security + `file_permissions` (`view|comment|edit`) in `supabase/migrations/001_community_rls.sql`. Ready to connect **only after you approve Supabase's free-tier limits**.
9. **Version History, Code Export & Collaboration Adapter:** Unlimited named local snapshots with automatic `pre_restore` safety backup, **React + Tailwind (`.tsx`)** code generator, and local-safe Yjs `CollaborationAdapter`.
10. **Websites (Static Export) & Local MCP Server:** Additive CMS collections (with linked collection references), SEO meta tags, Open Graph, responsive breakpoints, scroll/hover animations, `_redirects` generator, clean **static HTML export**, and a read-only stdio **MCP server** (`mcp-server/draftloom-mcp.mjs`, uses built-in `node:sqlite` + repo `yjs`).

---

## Outside Services — Free-Tier Limits (Opt-In Only, Never Active Automatically)

- **Gemini API (optional AI features):** Free tier requires your own Google AI Studio key (no credit card required for free tier). Rate/daily quotas apply and vary by model; Draftloom detects HTTP `429` / `RESOURCE_EXHAUSTED` and stops cleanly without switching to paid billing.
- **Supabase (optional login, cloud sync, share permissions, community, live cursors):** Free tier includes limited database size, file storage, monthly active users, and projects that pause when inactive — check https://supabase.com/pricing before creating a project.
- **Skipped paid/hosted services & free alternatives:** Custom domains, paid hosting, staging/branch previews, analytics, and A/B testing are intentionally skipped. Export clean static HTML from Draftloom and deploy free on GitHub Pages, Cloudflare Pages, or Netlify free tiers (or open locally).

---

## Setup, Tests & Build

```bash
npm install
npm run typecheck
npm test
npm run dev
npm run dist:win   # outputs release/Draftloom-Setup-1.0.0-x64.exe (assisted NSIS with directory picker)
npm run dist:mac   # run on macOS for .dmg (arm64 / x64)
```

## Local MCP Server Usage

```bash
node mcp-server/draftloom-mcp.mjs --db "C:\Users\<YOU>\AppData\Roaming\draftloom\draftloom.db"
```

Exposes read-only tools: `list_workspaces`, `list_files`, `get_design_tokens`, `get_file_layers`.
