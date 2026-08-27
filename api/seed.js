const { kvSet, kvExists } = require("../lib/kv");

// The 22 coins provided at launch. This endpoint is safe to hit more than
// once — anything already seeded is skipped.
const SEED_LINKS = [
  "https://dexscreener.com/robinhood/0xacea8920877840033f0275c37f9b61550b5326917e948bcf8339714d96f9521a",
  "https://dexscreener.com/robinhood/0x66ece80a4b7a5a48034c58b8f812ed476fca6fc8",
  "https://dexscreener.com/robinhood/0x835e4b15d72029866108393f1bbcb34d7bc04399",
  "https://dexscreener.com/robinhood/0x65137af8c54199628f74db33573b3cdde7409be9",
  "https://dexscreener.com/robinhood/0x94fc447f9e93b05af8ad8fbcac3549508cda0346",
  "https://dexscreener.com/robinhood/0xa70fc67c9f69da90b63a0e4c05d229954574e313",
  "https://dexscreener.com/robinhood/0x1f00bab0dfb60102287e2508b7d41a0a97a9dec2c9317bc9c81a4fb91a731be3",
  "https://dexscreener.com/robinhood/0x9c49f21adda14af527bc56c2a8fab854f6248685",
  "https://dexscreener.com/robinhood/0x0e49718b25e1cdf49bc62068198465b1681827e5",
  "https://dexscreener.com/robinhood/0x2a004148be6efee250420d93a1ac6393e32d2d60",
  "https://dexscreener.com/robinhood/0x2e3d2bdc4a6e048baef175c04deb6e18d33662e5",
  "https://dexscreener.com/robinhood/0x9870c395bfa68c9f23d7c232fa5a37bf063aae35",
  "https://dexscreener.com/robinhood/0x52fcb1d83191e06ef2d2d9f460609ca22a923558",
  "https://dexscreener.com/robinhood/0x3f98045d6bc0fef56bf69e85f1efa7f5100e7c48",
  "https://dexscreener.com/robinhood/0xac870e97fc1fe981f4d887e5f453203745a15ef4",
  "https://dexscreener.com/robinhood/0xeb2c117d2636c6488af61ad549aa9a705c133b1b",
  "https://dexscreener.com/robinhood/0x5204eec42321b146a2dd2d1aa3f590bd9fb92adb",
  "https://dexscreener.com/robinhood/0xb2ba374659e7df6e2a6165b4b6cdf5737e76a002",
  "https://dexscreener.com/robinhood/0x0b92f58548596aca757cc61f07b686f059da63cb",
  "https://dexscreener.com/robinhood/0x2b0d0183d017c58b924401ca8ac362f6e01f0e9e",
  "https://dexscreener.com/robinhood/0x451c0da3b774045a822a129eedcc5c667dcbfdd8",
  "https://dexscreener.com/robinhood/0x39a200271525e9641e799127bdab299daef21953",
  "https://dexscreener.com/robinhood/0x4b175669b6a8a5edd7a53261bfcd8ea41f9ed7a0"
];

function parseDexscreenerUrl(url) {
  try {
    const u = new URL(url.trim());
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
  const results = [];

  for (const url of SEED_LINKS) {
    const parsed = parseDexscreenerUrl(url);
    if (!parsed) {
      results.push({ url, status: "skipped-bad-url" });
      continue;
    }
    const id = "seed_" + parsed.pairAddress.toLowerCase();
    const key = "listing:" + id;

    try {
      const already = await kvExists(key);
      if (already) {
        results.push({ url, status: "already-seeded" });
        continue;
      }

      const meta = await fetchPairMeta(parsed.chainSlug, parsed.pairAddress);
      if (!meta) {
        results.push({ url, status: "dexscreener-lookup-failed" });
        continue;
      }

      const listing = {
        id,
        name: meta.name,
        ticker: meta.symbol,
        imageUrl: "",
        dexscreenerUrl: url,
        txHash: "seed",
        listedAt: Date.now()
      };

      await kvSet(key, JSON.stringify(listing));
      results.push({ url, status: "seeded", name: meta.name, ticker: meta.symbol });
    } catch (e) {
      results.push({ url, status: "error", message: e.message });
    }
  }

  res.status(200).json({ done: true, results });
};
