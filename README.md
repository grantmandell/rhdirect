# RobinhoodMemes

A meme coin directory for Robinhood Chain (chain ID 4663), with live prices
pulled from Dexscreener and a paid, self-serve "Get Listed" flow that verifies
payment directly on-chain before listing anyone.

## What's in this project

```
index.html              the whole site (frontend)
admin.html              simple page for manually adding a coin (no payment)
api/config.js           GET  - public config (receiver address, chain id, fee)
api/listings.js         GET  - returns all listings
api/verify-and-list.js  POST - verifies an ETH payment on-chain, then lists the coin
api/admin-add.js        POST - manually add a coin, protected by ADMIN_SECRET
api/seed.js             GET  - re-runnable job to load the launch list of coins
lib/kv.js               shared helper for talking to Vercel KV (storage)
lib/config.js           shared config (receiver address, RPC URL, minimum fee, admin secret)
```

There's no build step and no npm dependencies — this deploys as-is.

## Deploy steps

### 1. Get the code onto Vercel

Easiest path: push this folder to a GitHub repo, then in Vercel click
**Add New -> Project** and import that repo. (You can also deploy from your
machine with the Vercel CLI: run `vercel` from inside this folder.)

When Vercel asks for a framework preset, choose **Other** — there's nothing
to build.

### 2. Attach storage (this is the important step)

The site needs somewhere to actually save listings. Without this step, the
directory will always look empty and "Get Listed" will fail.

> Note: "Vercel KV" as a standalone product was retired in late 2024. Storage
> now goes through the **Vercel Marketplace**, most commonly as an Upstash
> Redis database — same underlying thing, different place to find it.

1. Open your project in the Vercel dashboard.
2. Go to the **Storage** tab.
3. Click **Marketplace Database** (or **Browse Marketplace**), search for
   **Redis** or **Upstash**, and create a database.
4. Connect it to this project when prompted.
5. Vercel injects the credentials as environment variables automatically.
   Depending on how the integration provisions things, you'll get either
   `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or the older
   `KV_REST_API_URL` / `KV_REST_API_TOKEN` names — this project's code
   (`lib/kv.js`) checks for both, so either one works with no changes needed.
6. Redeploy when prompted.

If you'd rather do it from the command line: `vercel install upstash` from
inside this project folder walks you through the same thing.

### 3. Load the initial 22 coins

Once deployed, visit this URL once in your browser:

```
https://your-domain.vercel.app/api/seed
```

It fetches each coin's name, ticker, and X profile straight from Dexscreener
and saves them. It's safe to visit more than once — anything already seeded
gets skipped, so you won't get duplicates.

### 4. You're live

Visit your domain. You should see the 22 coins in the ticker tape and grid,
sorted by market cap. The "Get Listed" button now runs against your real
Vercel KV storage and does a real on-chain check against Robinhood Chain
before listing anyone.

## Adding coins yourself, without payment

Two ways to add coins directly, no ETH required:

**One-off additions — use `admin.html`:**

1. Set an environment variable in Vercel: `ADMIN_SECRET` = any password you choose (Project Settings -> Environment Variables), then redeploy.
2. Visit `https://your-domain.vercel.app/admin.html`.
3. Enter that same secret once (it's remembered in your browser after that) and paste a Dexscreener link. Name, ticker, and image are pulled automatically from Dexscreener if you leave them blank — or you can type your own to override.
4. Click **Add to directory**. It shows up immediately, no chain check involved.

Keep the `admin.html` URL and secret private — anyone with both can add coins for free. There's no login system beyond the shared secret, by design, to keep this simple.

**Bulk additions — edit `api/seed.js`:**

Add more Dexscreener links to the `SEED_LINKS` array at the top of that file, redeploy, then visit `/api/seed` again. It only adds links that aren't already in the directory, so it's always safe to re-run.

## Changing the receiver wallet or fee

Payment verification is enforced server-side in `api/verify-and-list.js`
(and `lib/config.js`), not in the browser — so this can't be bypassed by
someone reading your page's source.

To change the wallet that receives listing fees, either:

- Edit `RECEIVER_ADDRESS` directly in `lib/config.js`, or
- Set an environment variable in the Vercel dashboard named
  `LISTING_RECEIVER_ADDRESS` (Project Settings -> Environment Variables),
  which overrides the hardcoded value without a code change.

The listing fee is currently fixed at 0.1 ETH (`MIN_WEI` in `lib/config.js`).

## Notes / limitations to know about

- **Image URLs are trusted as-is.** There's no upload or hosting — if a
  submitter leaves the image field blank, the site pulls whatever image
  Dexscreener has on file for that token; if they type a URL, that's shown
  directly with no validation of its contents.
- **The X post mentioned in the listing modal is not automated.** The
  copy says every listing includes a promotional post on X, but nothing in
  this code actually posts anything — that's on you to do manually, or to
  wire up the X API separately if you want it automatic.
- **Vercel KV's free tier has usage limits** (requests and storage size).
  This directory is lightweight, so you're unlikely to hit them at small
  scale, but worth knowing if the coin count or traffic grows a lot.
- **Rate limits**: Dexscreener's public API allows up to 300 requests/min.
  The frontend refreshes prices for every visible listing every 30 seconds
  per visitor's browser — fine at low traffic, but if you get a lot of
  concurrent visitors and a large number of listings, you may want to move
  price refreshing to a server-side cached endpoint instead.
