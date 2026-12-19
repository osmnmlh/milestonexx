import { defineChain } from "viem";

// Source: https://docs.monad.xyz/ai/current-facts — re-check before the demo.
export const monadTestnet = defineChain({
  id: 10143,
  name: "Monad Testnet",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_RPC_URL ?? "https://testnet-rpc.monad.xyz"],
      webSocket: [process.env.NEXT_PUBLIC_WS_URL ?? "wss://testnet-rpc.monad.xyz"],
    },
  },
  blockExplorers: {
    default: { name: "MonadVision", url: "https://testnet.monadvision.com" },
  },
  testnet: true,
});

export const txUrl = (hash: string) => `${monadTestnet.blockExplorers.default.url}/tx/${hash}`;
export const addrUrl = (a: string) => `${monadTestnet.blockExplorers.default.url}/address/${a}`;
