# Running 21ID Apps

## Run locally

Needs Bun and the `serverless` repository, with its dependencies installed, next to this folder.
This project has no dependencies of its own.

```sh
bun run dev            # http://localhost:4331, made-up apps and a stand-in for 21ID
bun run test && bun run typecheck && bun run brand
```

`bun run dev` prints an address that switches the stand-in between its states (API error, empty list, slow
answer, cancelled or broken sign-in, widgets). The production API answers this site's own address only, so the real
list cannot be loaded from localhost.

## Publish

The app is static: no server, no secrets, no container. Production steps need the owner's go.

1. Deploy the web-app and the apps host that support the directory.
2. In 21ID, register a public app: domain `21app.uz`, redirect address `https://21app.uz/`, scopes `openid` and
   `profile`, with a hosted mini-app. Have the app and the mini-app approved.
3. Set `DIRECTORY_SLUG=directory` for the web-app, then in its container run
   `python -m web21.manage directory <APP_ID>` (gives the app the reserved short name) and
   `python -m web21.sync_clients --app <APP_ID>`: read the dry run, repeat with `--apply`. The client must end up
   with the redirect address `https://21app.uz/` and the web origin `https://21app.uz`.
4. Hide the app from its own list: `PATCH /api/apps/<APP_ID>/directory` with `{"hidden": true}`. Keep the
   mini-app itself listed, otherwise the host answers 404.
5. `21id link directory` here writes `appId` to `21id.json`. Without it the site is built without the sign-in button.
6. `21id deploy`.
7. Set `DIRECTORY_SLUG=directory` for the apps host too, update `traefik-21app.yml` and point the DNS records of
   `21app.uz` at the server.
8. Open `https://21app.uz/`: the list, one app, sign-in, sign-out.

Undo: `21id rollback`, or an empty `DIRECTORY_SLUG` on the host to close the address.

## What is kept

| Where | What | Until |
|---|---|---|
| Browser, `localStorage` | ids of the last 6 opened apps, theme, language | cleared by the student |
| Tab, `sessionStorage` | name of the signed-in student | sign-out or the tab closes |

Tokens are dropped right after the name is read, and an opened app receives nothing from this site.
Signing out here does not sign the student out of 21ID.

## Limits to know

- `https://directory.21app.uz` leads to `https://21app.uz`: the API accepts only the latter.
- Inside 21ID the page has no sign-in button, because the sign-in page does not open in a frame.
- Widgets run in closed frames with the example data of their manifest. This site never asks for real widget data.
- Names and descriptions of apps have one language, the one their owner wrote.
