<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application rules

- Keep the supplied calculation engine, its tests, and JSON data byte-for-byte unchanged; all tax calculations must go through useEngine so reference results remain authoritative.
- Keep app access and simulations browser-only, using guarded rf: storage helpers; the code gate is a convenience, not a security boundary.
- Preserve the template's TanStack routing and SSR bootstrap while keeping application operations client-side; no new server functions or services are needed.
- Keep noUncheckedIndexedAccess disabled for compatibility with the unchanged supplied engine and its reference tests; validate external values at application boundaries instead of changing those source files.
- Access uses a single code (hash only in src/config/access.ts) that grants every product; tests add fictional partial-access codes in src/test/render-app.tsx, and e2e reads the real code from RF_CODIGO_ACESSO, so the plaintext code never lives in the repo.
