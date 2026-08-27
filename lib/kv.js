// Thin wrapper around the Upstash Redis REST API. Vercel's storage integration
// (Storage tab -> Marketplace -> Redis/Upstash) injects credentials as env vars,
// but the exact names differ depending on how the integration was set up:
// newer installs use UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN, while
// older ones (or migrated "Vercel KV" stores) use KV_REST_API_URL / KV_REST_API_TOKEN.
// We accept either so this works regardless of which one you end up with.

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(cmd) {
  if (!KV_URL || !KV_TOKEN) {
    throw new Error(
      "No Redis storage is connected to this project yet. In the Vercel dashboard, go to Storage -> Marketplace, install a Redis (Upstash) database, connect it to this project, then redeploy."
    );
  }
  const res = await fetch(KV_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(cmd)
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function kvGet(key) {
  return redis(["GET", key]);
}

async function kvSet(key, value) {
  return redis(["SET", key, value]);
}

async function kvExists(key) {
  const r = await redis(["EXISTS", key]);
  return r === 1;
}

async function kvKeys(pattern) {
  const r = await redis(["KEYS", pattern]);
  return r || [];
}

async function kvMget(keys) {
  if (!keys || keys.length === 0) return [];
  return redis(["MGET", ...keys]);
}

module.exports = { kvGet, kvSet, kvExists, kvKeys, kvMget };
