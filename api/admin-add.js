const { kvSet, kvExists } = require("../lib/kv");
const { ADMIN_SECRET } = require("../lib/config");

function parseDexscreenerUrl(url) {
  try {
    const u = new URL(String(url).trim());
    if (!u.hostname.includes("dexscreener.com")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { chainSlug: parts[0], pairAddress: parts[1] };
  } catch (e) {
    return null;
  }
}

async function fetchPairMeta(chainSlug, pairAddress) {
  try {
    const res = await fetch(`https://api.dexscreener.com/latest/dex/pairs/${chainSlug}/${pairAddress}`);
    if (!res.ok) return null;
    const data = await res.json();
    const pair = data && data.pairs && data.pairs[0];
    if (!pair) return null;
    return {
      name: (pair.baseToken && pair.baseToken.name) || pairAddress.slice(0, 8),
      symbol: (pair.baseToken && pair.baseToken.symbol) || "???"
    };
  } catch (e) {
    return null;
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  if (!ADMIN_SECRET) {
    res.status(500).json({
      ok: false,
      error: "ADMIN_SECRET isn't set on this deployment yet. Add it in Vercel -> Project Settings -> Environment Variables, then redeploy."
    });
    return;
  }

  const providedSecret = req.headers["x-admin-secret"] || (req.body && req.body.secret) || "";
  if (providedSecret !== ADMIN_SECRET) {
    res.status(401).json({ ok: false, error: "Wrong admin secret." });
    return;
  }

  const body = req.body || {};
  const dexscreenerUrl = (body.dexscreenerUrl || "").toString().trim();
  const nameOverride = (body.name || "").toString().trim();
  const tickerOverride = (body.ticker || "").toString().trim().replace(/^\$/, "");
  const imageUrl = (body.imageUrl || "").toString().trim();

  if (!dexscreenerUrl) {
    res.status(400).json({ ok: false, error: "A Dexscreener link is required." });
    return;
  }

  const parsed = parseDexscreenerUrl(dexscreenerUrl);
  if (!parsed) {
    res.status(400).json({ ok: false, error: "That doesn't look like a valid Dexscreener link." });
    return;
  }

  try {
    let name = nameOverride;
    let ticker = tickerOverride;

    // Only hit Dexscreener if the admin didn't type name/ticker themselves.
    if (!name || !ticker) {
      const meta = await fetchPairMeta(parsed.chainSlug, parsed.pairAddress);
      if (!meta && (!name || !ticker)) {
        res.status(400).json({
          ok: false,
          error: "Couldn't look up that token on Dexscreener, and no name/ticker was provided manually. Try again, or fill in name and ticker yourself."
        });
        return;
      }
      name = name || (meta && meta.name) || "Unknown Coin";
      ticker = ticker || (meta && meta.symbol) || "???";
    }

    const id = `${ticker.toLowerCase().replace(/[^a-z0-9]/g, "") || "coin"}_admin_${Date.now()}`;
    const listing = {
      id,
      name: name.slice(0, 80),
      ticker: ticker.slice(0, 20),
      imageUrl: imageUrl.slice(0, 500),
      dexscreenerUrl: dexscreenerUrl.slice(0, 500),
      txHash: "admin",
      listedAt: Date.now()
    };

    await kvSet("listing:" + id, JSON.stringify(listing));
    res.status(200).json({ ok: true, listing });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: e.message || "Something went wrong adding this coin." });
  }
};
