const { kvKeys, kvMget } = require("../lib/kv");

module.exports = async (req, res) => {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const keys = await kvKeys("listing:*");
    if (!keys || keys.length === 0) {
      res.status(200).json({ listings: [] });
      return;
    }

    const values = await kvMget(keys);
    const listings = values
      .filter(Boolean)
      .map((v) => {
        try {
          return JSON.parse(v);
        } catch (e) {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => (b.listedAt || 0) - (a.listedAt || 0));

    res.status(200).json({ listings });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || "Failed to load listings" });
  }
};
