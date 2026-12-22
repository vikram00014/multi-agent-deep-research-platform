# Delve client

This repository contains the browser workspace deployed on Vercel. The [Delve API](https://github.com/designnest411-stack/Delve_b) runs on Render and manages Gemini model selection, quotas and fallback requests.

## Local setup

Use Node.js 22.12 or newer and the included npm lockfile. From the frontend directory, run `npm ci --ignore-scripts`. Create a local `.env` from [.env.example](.env.example) if you do not have one.

| Setting | Local value |
| --- | --- |
| `VITE_API_BASE` | `http://127.0.0.1:8000` |
| `VITE_SUPABASE_URL` | Project URL used by the API |
| `VITE_SUPABASE_ANON_KEY` | Public browser key for that project |

Vite embeds these settings in the public build. Keep all server credentials out of the frontend. Enable Supabase email and password authentication and configure the site URL and allowed confirmation redirects for your environment.

Start the API with migrations 001 through 006 applied. Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` and open `http://127.0.0.1:5173`. The browser origin must appear in the API's `FRONTEND_ORIGINS` setting.

## Workspace

1. Sign in and enter a research question. **Attach PDFs** lets you upload files or select saved PDFs.
2. Select **Quick** to skip review, **Standard** for one review round or **Deep** for two. Standard is the default.
3. Open **Paper settings** to choose a research article, literature review, system paper or position paper. The available formats are IEEE, ACM, APA 7 and MLA 9. The default is a research article in IEEE format.
4. Choose **Start research** or press Ctrl+Enter or Cmd+Enter. You can cancel a running session. **Retry research** starts a failed or cancelled session over. Checkpoint resume is available through the API.
5. Open **Paper** to browse the outline, copy Markdown or export a PDF or LaTeX ZIP. You can change the format in the export dialog. Review **Sources** to check the evidence and **Details** for review rounds, model token estimates and available format checks.

Detaching a PDF keeps it in **Saved PDFs**. Deleting a saved file removes its indexed passages. Delete related sessions separately to remove existing drafts. Check each cited source and any generated analysis before reuse.

## Checks and release

- `npm run typecheck` checks TypeScript. `npm run build` checks types and builds `dist/`.
- `npm test` exercises account changes in Chrome with a mock API and synthetic data. Set `CHROME_PATH` to a Chromium executable if Chrome is outside its standard location.
- `npm audit` checks the locked dependency tree.

### Vercel deployment

Build from [Delve_f](https://github.com/designnest411-stack/Delve_f) with `npm run build` and publish `dist/`. Set the three public variables above for production. For the current Render service, use `VITE_API_BASE=https://delve-b.onrender.com`. Include the deployed client origin in the API's `FRONTEND_ORIGINS`.

Rebuild the client when its code or public build settings change. A backend-only release, such as a Gemini fallback update, does not trigger a Vercel deployment. Check the [API version](https://delve-b.onrender.com/health) and [readiness](https://delve-b.onrender.com/ready) on Render.

Keep WebSockets enabled on the API proxy. The browser sends a single-use ticket in the first WebSocket message. When upgrading from a client that sent tickets in the URL, coordinate the API and client releases and reload open browser tabs.
