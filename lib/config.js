// Central config, overridable via environment variables in the Vercel dashboard
// (Project Settings -> Environment Variables) without touching code.

const RECEIVER_ADDRESS = (
  process.env.LISTING_RECEIVER_ADDRESS || "0x52d2b1164b6794B2Ca1582f0Ba67a7efA203FA5a"
).toLowerCase();

const RPC_URL = process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com";

const CHAIN_ID = 4663;

// 0.1 ETH in wei, as a BigInt for exact comparison (never use floats for money math)
const MIN_WEI = 100000000000000000n;

// Required to use the manual "add a coin yourself" endpoint (api/admin-add.js)
// and the admin.html page. Set this in the Vercel dashboard under
// Project Settings -> Environment Variables. There is no default — if it's
// unset, the admin endpoint refuses all requests.
const ADMIN_SECRET = process.env.ADMIN_SECRET || "";

module.exports = { RECEIVER_ADDRESS, RPC_URL, CHAIN_ID, MIN_WEI, ADMIN_SECRET };
