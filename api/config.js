const { RECEIVER_ADDRESS, RPC_URL, CHAIN_ID } = require("../lib/config");

module.exports = async (req, res) => {
  res.status(200).json({
    receiverAddress: RECEIVER_ADDRESS,
    rpcUrl: RPC_URL,
    chainId: CHAIN_ID,
    feeEth: "0.1"
  });
};
