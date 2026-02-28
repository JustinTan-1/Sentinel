// ─── Monad Testnet Contract Addresses ─────────────────────────────────

export const WMON = "0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A" as const;
export const USDC = "0xf817257fed379853cDe0fa4F97AB987181B1E5Ea" as const;
export const USDT = "0x88b8E2161DEDC77EF4ab7585569D2415a1C1055D" as const;
export const WETH = "0xB5a30b0FDc5EA94A52fDc42e3E9760Cb8449Fb37" as const;

// Uniswap V3 on Monad Testnet
export const UNISWAP_SWAP_ROUTER = "0xfe31f71c1b106eac32f1a19239c9a9a72ddfb900" as const;
export const UNISWAP_FACTORY = "0x204faca1764b154221e35c0d20abb3c525710498" as const;
export const UNISWAP_QUOTER = "0x661e93cca42afacb172121ef892830ca3b70f08d" as const;
export const UNISWAP_UNIVERSAL_ROUTER = "0x0d97dc33264bfc1c226207428a79b26757fb9dc3" as const;
export const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3" as const;

export const ETH_TOKEN = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE" as const;

// ─── Token metadata ───────────────────────────────────────────────────

export const TOKENS = {
  MON: { symbol: "MON", name: "Monad", decimals: 18, address: null },
  WMON: { symbol: "WMON", name: "Wrapped MON", decimals: 18, address: WMON },
  USDC: { symbol: "USDC", name: "USD Coin", decimals: 6, address: USDC },
  USDT: { symbol: "USDT", name: "Tether USD", decimals: 6, address: USDT },
  WETH: { symbol: "WETH", name: "Wrapped ETH", decimals: 18, address: WETH },
} as const;

export type TokenKey = keyof typeof TOKENS;

// ─── ABIs (minimal, only what we need) ────────────────────────────────

export const ERC20_ABI = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
  {
    name: "symbol",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
] as const;

// Uniswap V3 SwapRouter02 — exactInputSingle
export const SWAP_ROUTER_ABI = [
  {
    name: "exactInputSingle",
    type: "function",
    stateMutability: "payable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "tokenIn", type: "address" },
          { name: "tokenOut", type: "address" },
          { name: "fee", type: "uint24" },
          { name: "recipient", type: "address" },
          { name: "amountIn", type: "uint256" },
          { name: "amountOutMinimum", type: "uint256" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
        ],
      },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
  },
  {
    name: "multicall",
    type: "function",
    stateMutability: "payable",
    inputs: [
      { name: "deadline", type: "uint256" },
      { name: "data", type: "bytes[]" },
    ],
    outputs: [{ name: "results", type: "bytes[]" }],
  },
] as const;

// Uniswap V3 QuoterV2 — quoteExactInputSingle
export const QUOTER_ABI = [
  {
    name: "quoteExactInputSingle",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "tokenIn", type: "address" },
          { name: "tokenOut", type: "address" },
          { name: "amountIn", type: "uint256" },
          { name: "fee", type: "uint24" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
        ],
      },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "sqrtPriceX96After", type: "uint160" },
      { name: "initializedTicksCrossed", type: "uint32" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
] as const;
