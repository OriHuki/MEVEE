# Publish the website

The website runs on [Cloudflare](https://www.cloudflare.com), on the free plan, in an account that is only for MEVEE. After it is connected once, every push to `main` publishes the new version by itself. [GitHub Actions](../.github/workflows/tests.yml) does this, and only if all checks pass.

## Connect it once

1. **Make a separate account.** In the [Cloudflare dashboard](https://dash.cloudflare.com), go to **Accounts**, then **Create Account**, and name it `MEVEE`. The same login works. Check that MEVEE is the open account before each of the next steps.
2. **Choose the address.** Open [this page](https://dash.cloudflare.com/?to=/:account/workers/onboarding), choose the MEVEE account and pick a free name, for example `mevee-app`. The address is then `https://mevee.mevee-app.workers.dev`. The name is public.
3. **Make a key.** In the MEVEE account, open the account API tokens page, then **Create Token**, and choose the template **Edit Cloudflare Workers**. Limit it to the MEVEE account. Copy the token, because it is shown only once.
4. **Give the key to GitHub.** In the repository, open [Settings, Secrets and variables, Actions](https://github.com/OriHuki/MEVEE/settings/secrets/actions) and add two secrets:
   - `CLOUDFLARE_API_TOKEN`: the token
   - `CLOUDFLARE_ACCOUNT_ID`: the account ID of MEVEE, from its **Workers & Pages** page
5. **Publish.** Open [Actions, Tests](https://github.com/OriHuki/MEVEE/actions/workflows/tests.yml) and press **Run workflow**. The address appears in the summary of the run.

Never write the token in a file, a chat or an issue. If it leaks, delete it in Cloudflare and make a new one.

If the address asks visitors to sign in, open the Worker in Cloudflare, then **Access** (or **Security**), and make it public.

## Why not Cloudflare's own GitHub connection

[Cloudflare says](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) that a GitHub account should point to only one Cloudflare account. A key in GitHub does not touch the connection of another project, and it can reach only the MEVEE account.

## Check it

1. The publish step runs `scripts/check-online.mjs` on the public address. It creates a test event, tries the main actions and deletes the event. To run it by hand: `node scripts/check-online.mjs https://THE-ADDRESS`.
2. Turn off Wi-Fi on a phone, open the address, create an event and send its link to a second phone.

## Try it on your own computer first

Run `npx wrangler@4.177.0 dev` and open http://localhost:8787. This is Cloudflare's own software on your computer, without an account. In PowerShell, write `npx.cmd` if `npx` is blocked. For daily work, `node src/server.js` is enough.

## Take it offline

In the dashboard, open the Worker, then **Settings**, and delete it. This also deletes all events.

## Good to know

- **Cost:** nothing on the free plan. After 100,000 requests in a day it stops answering until the next day.
- **Separate limit:** the daily limit belongs to the whole Cloudflare account. This is why MEVEE has its own account: it cannot stop another project, and no other project can stop MEVEE.
- **Names of guests** are stored by Cloudflare until the event is deleted. Cloudflare also sees the internet address of each visitor, as every host does. MEVEE does not save it.
- The settings are in [wrangler.jsonc](../wrangler.jsonc). The key is a GitHub secret, not a file in the repository.
