const { kvSet, kvExists } = require("../lib/kv");
const { RECEIVER_ADDRESS, RPC_URL, MIN_WEI } = require("../lib/config");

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

async function rpcCall(method, params) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || "RPC error");
  return data.result;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const body = req.body || {};
  const name = (body.name || "").toString().trim();
  const ticker = (body.ticker || "").toString().trim().replace(/^\$/, "");
  const imageUrl = (body.imageUrl || "").toString().trim();
  const dexscreenerUrl = (body.dexscreenerUrl || "").toString().trim();
  const txHash = (body.txHash || "").toString().trim();

  if (!name || !ticker || !dexscreenerUrl) {
    res.status(400).json({ ok: false, error: "Name, ticker, and Dexscreener link are all required." });
    return;
  }

  const parsed = parseDexscreenerUrl(dexscreenerUrl);
  if (!parsed) {
    res.status(400).json({ ok: false, error: "That doesn't look like a valid Dexscreener link." });
    return;
  }

  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    res.status(400).json({ ok: false, error: "That doesn't look like a valid transaction hash." });
    return;
  }

  const txKey = "usedtx:" + txHash.toLowerCase();

  try {
    const alreadyUsed = await kvExists(txKey);
    if (alreadyUsed) {
      res.status(409).json({ ok: false, error: "This transaction has already been used for a listing." });
      return;
    }

    const tx = await rpcCall("eth_getTransactionByHash", [txHash]);
    if (!tx) {
      res.status(400).json({
        ok: false,
        error: "Transaction not found yet. It may still be pending — wait for confirmation and try again."
      });
      return;
    }

    const receipt = await rpcCall("eth_getTransactionReceipt", [txHash]);
    if (!receipt || receipt.status !== "0x1") {
      res.status(400).json({ ok: false, error: "This transaction failed or hasn't confirmed yet." });
      return;
    }

    if (!tx.to || tx.to.toLowerCase() !== RECEIVER_ADDRESS) {
      res.status(400).json({ ok: false, error: "This transaction wasn't sent to the listing wallet." });
      return;
    }

    const valueWei = BigInt(tx.value);
    if (valueWei < MIN_WEI) {
      const sentEth = Number(valueWei) / 1e18;
      res.status(400).json({ ok: false, error: `Only ${sentEth} ETH was sent — the listing fee is 0.1 ETH.` });
      return;
    }

    // All checks passed server-side against the real chain — create the listing.
    const listing = {
      id: `${ticker.toLowerCase().replace(/[^a-z0-9]/g, "") || "coin"}_${Date.now()}`,
      name: name.slice(0, 80),
      ticker: ticker.slice(0, 20),
      imageUrl: imageUrl.slice(0, 500),
      dexscreenerUrl: dexscreenerUrl.slice(0, 500),
      txHash,
      listedAt: Date.now()
    };

    await kvSet("listing:" + listing.id, JSON.stringify(listing));
    await kvSet(txKey, listing.id);

    res.status(200).json({ ok: true, listing });
  } catch (e) {
    console.error(e);
    res.status(500).json({
      ok: false,
      error: e.message && e.message.includes("Redis storage")
        ? e.message
        : "Couldn't verify against Robinhood Chain right now. Try again in a moment."
    });
  }
};
