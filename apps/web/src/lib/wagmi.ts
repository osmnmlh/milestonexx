import { createConfig, fallback, http, webSocket } from "wagmi";
import { injected } from "wagmi/connectors";
import { monadTestnet } from "./chain";

export const wagmiConfig = createConfig({
  chains: [monadTestnet],
  connectors: [injected()],
  transports: {
    // WebSocket first for live events (300 ms blocks), HTTP fallback.
    [monadTestnet.id]: fallback([webSocket(), http()]),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
