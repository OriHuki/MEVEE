# Publish the website

The website is at **https://mevee.mevee.workers.dev**. It runs on [Cloudflare](https://www.cloudflare.com), on the free plan, in an account that is only for MEVEE.

## How a change gets online

1. Push to `main` on GitHub.
2. Cloudflare sees the push, takes the code and runs all the tests.
3. If they pass, it publishes the new version. If one fails, it stops, and the old version stays online.

The rule in step 3 is the `build` line in [wrangler.jsonc](../wrangler.jsonc). GitHub runs more checks after the same push, such as Windows and `trace-check`. Cloudflare does not wait for those, so look at both results: they appear next to the commit on GitHub.

## Check it

1. Run `node scripts/check-online.mjs https://mevee.mevee.workers.dev`. It creates a test event, tries the main actions and deletes the event.
2. Turn off Wi-Fi on a phone, open the address, create an event and send its link to a second phone.

## Connect it again, if it is ever needed

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), choose the MEVEE account, then **Workers & Pages**, then **Create application**.
2. Connect GitHub, and allow only the MEVEE repository.
3. Name it `mevee` and press **Deploy**. The other settings come from wrangler.jsonc.

[Cloudflare says](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) that a GitHub account should point to only one Cloudflare account. So do not connect another project of the same GitHub account from a different Cloudflare account.

## Try it on your own computer first

Run `npx wrangler@4.177.0 dev` and open http://localhost:8787. This is Cloudflare's own software on your computer, without an account. In PowerShell, write `npx.cmd` if `npx` is blocked. For daily work, `node src/server.js` is enough.

## Take it offline

In the dashboard, open the Worker, then **Settings**, and delete it. This also deletes all events.

## Good to know

- **Cost:** nothing on the free plan. After 100,000 requests in a day it stops answering until the next day.
- **Separate limit:** the daily limit belongs to the whole Cloudflare account. This is why MEVEE has its own account: it cannot stop another project, and no other project can stop MEVEE.
- **Names of guests** are stored by Cloudflare until the event is deleted. Cloudflare also sees the internet address of each visitor, as every host does. MEVEE does not save it.
- The settings are in [wrangler.jsonc](../wrangler.jsonc). There are no passwords or keys in the repository.
