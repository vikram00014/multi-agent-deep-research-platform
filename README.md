# Delve

Delve turns a research question and optional PDFs into a draft, a source list and a record of the drafting process. The React client uses Supabase Auth. A FastAPI service runs a LangGraph workflow and stores sessions, document embeddings and progress in Supabase.

## Repositories and deployments

The two services have separate Git histories and release independently.

| Service | Local folder | Deployment repository | Host |
| --- | --- | --- | --- |
| Research API, Gemini settings and database migrations | `backend/` | [Delve_b](https://github.com/designnest411-stack/Delve_b) | Render |
| Browser workspace and paper reader | `frontend/` | [Delve_f](https://github.com/designnest411-stack/Delve_f) | Vercel |

This repository contains both services as regular folders. You can run them together from a single clone. This snapshot includes API 1.0.3 ([backend f52e621](https://github.com/designnest411-stack/Delve_b/commit/f52e62153b12f4eba19bbdae1eaded5c0a85e305)) and the [frontend at 842bae0](https://github.com/designnest411-stack/Delve_f/commit/842bae0b1d94fb0deda7b2d0cda6aaaaf1259c3c). Production deployments follow the two service repositories above. Changes pushed here do not automatically sync to those repositories.

A Gemini model change only needs a Render release. Check the deployed API version at [health](https://delve-b.onrender.com/health) and dependency readiness at [ready](https://delve-b.onrender.com/ready). A Vercel build is only needed when the client or its build settings change. Coordinate both releases if a change breaks compatibility.

## Run locally

1. Use Python 3.11 or 3.12, Node.js 22.12 or newer and a development Supabase project. Enable email and password authentication.
2. Follow the [API setup](backend/README.md) to apply migrations 001 through 006 in order, configure private settings and run the API at `http://127.0.0.1:8000`.
3. Follow the [client setup](frontend/README.md) to configure the public settings and open `http://127.0.0.1:5173`. Both services must use the same Supabase project.
4. Sign in, choose a paper type and style, and start a topic. Review the cited passages and source records before downloading a PDF or LaTeX bundle.

## What the results mean

- Search can use arXiv, Semantic Scholar, OpenAlex, Crossref, GitHub and optional Tavily. Availability depends on provider limits. Uploaded text can supply evidence when external retrieval returns nothing.
- The writer uses one ordered bibliography. Citation checks detect missing keys. Metadata completeness and source links cannot establish whether a source supports a claim. Check quotations, measurements, equations and attribution manually.
- IEEE, ACM, APA and MLA are draft layouts. Check the destination's requirements before submission. No sample charts are added to exports. The API includes session chat and checkpoint resume. The browser supports retry. Slides are disabled.
- Topics and search terms may reach external services. Relevant passages from uploads may be sent to the model provider. Only upload material you have permission to share.

## Upgrade from migration 004 and older socket clients

1. Restrict access to earlier application logs. Older versions could log the Gemini API key. Replace an exposed key in the server secret store and revoke the old key through the provider. Check historical logs and backups under your retention policy.
2. Prepare a database backup and test the upgrade in staging. Pause new job starts and drain old workers. For databases already at 004 apply [migrations 005 and 006](backend/supabase/migrations) once, in order. Migration 005 restricts direct writes and replaces job admission. Old workers cannot safely share this schema.
3. Install the pinned server dependencies in a fresh environment. Build the client with its production public settings. Deploy both services together. The client sends a single-use socket ticket in the first message. Earlier clients that put tickets in the URL need to reload.
4. Check `/health` and `/ready`, then test two different accounts, cancellation, retry, upload removal and one export in staging. Resume traffic once the checks pass. Keep the database backup and the matching previous applications together for rollback.

Stored drafts from earlier versions may have incorrect citation numbers. Check them against the original sources before reuse. The upgrade does not rewrite prior manuscripts or erase legacy local checkpoint files.

## Verification

The API and client guides include local test commands. The [checks workflow](.github/workflows/checks.yml) runs API tests, migration tests, the client build, browser account switching and npm audit on pushes and pull requests.

The Render blueprint in `Delve_b` builds from the repository root. The top-level blueprint in this combined workspace expects a `backend/` subdirectory.

## License

The project previously declared MIT licensing. This checkout has no license file. Confirm the intended notice with the maintainer before redistribution.
