# Netlify status (nobis23-werkstatt, mentalshift23)

**Result: NOT VERIFIED, nothing deployed.**

- `netlify` CLI is not installed on this machine and the registry is not reachable from my sandbox (`npx netlify` returned HTTP 403).
- No Netlify MCP tool is available to this agent.
- The site folders are outside my allowed workspace (access denied), so I could not inspect them and did not try to bypass that.

## Exact go-live commands (run yourself)

```powershell
npm i -g netlify-cli
netlify login
cd <path-to-nobis23-werkstatt-folder>
netlify link --name nobis23-werkstatt
netlify deploy --dir . --message "spotify links + auto-discount"     # draft preview first
netlify deploy --dir . --prod --message "spotify links + auto-discount"
```

Repeat in the `mentalshift23` project after applying the link patch from `WARM_TRAFFIC_PASTE.md` section 3.

## What the catalog says is already fixed locally (not deployed)

- werkstatt: Spotify links, SoundCloud cards, and the discount code passed through to Gumroad (`leak-1`, `FIXED_LOCALLY`).
- mentalshift23: copy-paste link block ready (`leak-4`, `SNIPPET_READY`).

After deploy, verify in a private window: every book card opens the Gumroad page with the correct price, and both Spotify links open.
