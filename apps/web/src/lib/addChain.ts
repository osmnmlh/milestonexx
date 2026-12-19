import type { EIP1193Provider } from "viem";
import { monadTestnet } from "./chain";

/** Fallback for wallets that don't know Monad Testnet: wallet_addEthereumChain (EIP-3085). */
export async function addMonadTestnet(provider: EIP1193Provider) {
  await provider.request({
    method: "wallet_addEthereumChain",
    params: [
      {
        chainId: `0x${monadTestnet.id.toString(16)}`,
        chainName: monadTestnet.name,
        nativeCurrency: monadTestnet.nativeCurrency,
        rpcUrls: [...monadTestnet.rpcUrls.default.http],
        blockExplorerUrls: [monadTestnet.blockExplorers.default.url],
      },
    ],
  });
}
