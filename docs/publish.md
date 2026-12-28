# Publish the website

The website runs on [Cloudflare](https://www.cloudflare.com), on the free plan. After it is connected once, every push to `main` publishes the new version by itself.

## Connect it once

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com) and go to **Workers & Pages**, then **Create application**.
2. Connect GitHub and choose the **MEVEE** repository.
3. Fill in the settings, and press **Deploy**:
   - Name: `mevee`
   - Build command: `node --test`
   - Deploy command: `npx wrangler@4.177.0 deploy`
4. Open the address that Cloudflare shows. If it asks you to sign in, the Worker is still private: open the Worker, go to **Security**, and make it public.

If a test fails, the build stops and the old version stays online.

## Check it

1. Run `node scripts/check-online.mjs https://THE-ADDRESS`. It creates a test event, tries the main actions and deletes the event.
2. Turn off Wi-Fi on a phone, open the address, create an event and send its link to a second phone.

## Try it on your own computer first

Run `npx wrangler@4.177.0 dev` and open http://localhost:8787. This is Cloudflare's own software on your computer, without an account. In PowerShell, write `npx.cmd` if `npx` is blocked. For daily work, `node src/server.js` is enough.

## Take it offline

In the dashboard, open the Worker, then **Settings**, and delete it. This also deletes all events.

## Good to know

- **Cost:** nothing on the free plan. After 100,000 requests in a day it stops answering until the next day.
- **Shared limit:** the daily limit belongs to the whole Cloudflare account. Heavy use of MEVEE can also stop other sites in the same account.
- **Names of guests** are stored by Cloudflare until the event is deleted. Cloudflare also sees the internet address of each visitor, as every host does. MEVEE does not save it.
- The settings are in [wrangler.jsonc](../wrangler.jsonc). There are no passwords or keys in the repository.
