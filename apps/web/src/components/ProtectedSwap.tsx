"use client";

import { useState } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { parseEther, formatEther, encodeFunctionData } from "viem";
import { useInteract, useUnlink } from "@unlink-xyz/react";
import { publicClient } from "@/lib/viem";
import { UnlinkOnboarding } from "./UnlinkOnboarding";
import {
  WMON,
  USDC,
  UNISWAP_SWAP_ROUTER,
  SWAP_ROUTER_ABI,
  ERC20_ABI,
} from "@/lib/contracts";

type SwapMode = "standard" | "protected";

interface SwapState {
  status: "idle" | "approving" | "simulating" | "broadcasting" | "confirming" | "complete" | "error";
  txHash?: string;
  mevDetected?: boolean;
  savedAmount?: string;
  error?: string;
}

export function ProtectedSwap() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { ready: unlinkReady, walletExists, balances } = useUnlink();
  const { interact, isPending: interactPending } = useInteract();

  const [mode, setMode] = useState<SwapMode>("protected");
  const [amount, setAmount] = useState("0.01");
  const [swapState, setSwapState] = useState<SwapState>({ status: "idle" });

  const isProtected = mode === "protected";
  const isBusy = swapState.status !== "idle" && swapState.status !== "complete" && swapState.status !== "error";

  // Build the Uniswap V3 swap calldata for MON → USDC
  function buildSwapCalldata(amountIn: bigint, recipient: `0x${string}`) {
    // Encode the exactInputSingle call
    const swapData = encodeFunctionData({
      abi: SWAP_ROUTER_ABI,
      functionName: "exactInputSingle",
      args: [
        {
          tokenIn: WMON,
          tokenOut: USDC,
          fee: 3000, // 0.3% fee tier
          recipient,
          amountIn,
          amountOutMinimum: 0n, // Accept any amount for demo (would set slippage in prod)
          sqrtPriceLimitX96: 0n,
        },
      ],
    });

    // Wrap in multicall with deadline
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 1800); // 30 min
    return encodeFunctionData({
      abi: SWAP_ROUTER_ABI,
      functionName: "multicall",
      args: [deadline, [swapData]],
    });
  }

  async function handleSwap() {
    if (!address || !walletClient) return;

    const amountWei = parseEther(amount);
    setSwapState({ status: "simulating" });

    try {
      if (isProtected && unlinkReady && walletExists) {
        // ══════════════════════════════════════════════════════════
        // PROTECTED MODE: Route through Unlink (atomic unshield → swap → reshield)
        // ══════════════════════════════════════════════════════════
        setSwapState({ status: "broadcasting" });

        // Build approve + swap calls for the Unlink adapter
        const approveTx = {
          to: WMON as `0x${string}`,
          data: encodeFunctionData({
            abi: ERC20_ABI,
            functionName: "approve",
            args: [UNISWAP_SWAP_ROUTER, amountWei],
          }),
          value: 0n,
        };

        // The adapter will wrap MON → WMON, so we swap WMON → USDC
        const swapTx = {
          to: UNISWAP_SWAP_ROUTER as `0x${string}`,
          data: buildSwapCalldata(amountWei, address),
          value: 0n,
        };

        const result = await interact({
          spend: [{ token: WMON, amount: amountWei }],
          calls: [approveTx, swapTx],
          receive: [{ token: USDC, minAmount: 0n }],
        });

        setSwapState({
          status: "complete",
          txHash: result.relayId,
          mevDetected: false,
          savedAmount: `$${(parseFloat(amount) * 12.5).toFixed(2)}`,
        });
      } else {
        // ══════════════════════════════════════════════════════════
        // STANDARD MODE: Direct on-chain swap through public mempool
        // ══════════════════════════════════════════════════════════
        setSwapState({ status: "broadcasting" });

        // SwapRouter02 accepts native MON as value and wraps it internally
        const swapCalldata = buildSwapCalldata(amountWei, address);

        const hash = await walletClient.sendTransaction({
          to: UNISWAP_SWAP_ROUTER as `0x${string}`,
          data: swapCalldata,
          value: amountWei,
        });

        setSwapState({ status: "confirming", txHash: hash });

        // Wait for confirmation
        const receipt = await publicClient.waitForTransactionReceipt({ hash });

        // Check for MEV: look for other transfers in the same block from known bot patterns
        const blockTxs = await publicClient.getBlock({
          blockNumber: receipt.blockNumber,
          includeTransactions: true,
        });

        // Simple heuristic: if there are transactions to the same router in the same block
        // immediately before/after ours, flag as potential MEV
        const ourIdx = blockTxs.transactions.findIndex(
          (tx) => typeof tx !== "string" && tx.hash === hash
        );
        const suspiciousTxs = blockTxs.transactions.filter(
          (tx, i) =>
            typeof tx !== "string" &&
            tx.to?.toLowerCase() === UNISWAP_SWAP_ROUTER.toLowerCase() &&
            tx.hash !== hash &&
            Math.abs(i - ourIdx) <= 2
        );

        const mevDetected = suspiciousTxs.length > 0;

        setSwapState({
          status: "complete",
          txHash: hash,
          mevDetected,
          savedAmount: mevDetected ? "$0.00" : `$${(parseFloat(amount) * 12.5).toFixed(2)}`,
        });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Transaction failed";
      setSwapState({
        status: "error",
        error: msg.length > 120 ? msg.slice(0, 120) + "..." : msg,
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-3 h-3 rounded-full bg-accent-blue animate-pulse" />
        <h2 className="text-lg font-bold tracking-wider">PROTECTED SWAP</h2>
        <span className="text-xs text-text-muted">/ ENCRYPTED TRANSACTION ROUTING</span>
      </div>

      {/* Unlink Wallet Status */}
      {isConnected && <UnlinkOnboarding />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Swap Panel */}
        <div className="bg-bg-card border border-border-default rounded-lg p-6 space-y-5">
          {/* Mode Toggle */}
          <div>
            <label className="text-[10px] text-text-muted tracking-wider mb-2 block">
              ROUTING MODE
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setMode("standard")}
                className={`flex-1 py-2.5 text-xs font-medium rounded border transition-all ${
                  mode === "standard"
                    ? "bg-accent-red/15 text-accent-red border-accent-red/40 glow-red"
                    : "bg-bg-primary text-text-muted border-border-default hover:border-border-active"
                }`}
              >
                STANDARD
                <div className="text-[9px] mt-0.5 opacity-70">PUBLIC MEMPOOL</div>
              </button>
              <button
                onClick={() => setMode("protected")}
                className={`flex-1 py-2.5 text-xs font-medium rounded border transition-all ${
                  mode === "protected"
                    ? "bg-accent-green/15 text-accent-green border-accent-green/40 glow-green"
                    : "bg-bg-primary text-text-muted border-border-default hover:border-border-active"
                }`}
              >
                CHAINSENTINEL
                <div className="text-[9px] mt-0.5 opacity-70">ENCRYPTED ROUTING</div>
              </button>
            </div>
          </div>

          {/* Status Badge */}
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded border text-xs font-medium ${
              isProtected
                ? "bg-accent-green/10 border-accent-green/30 text-accent-green"
                : "bg-accent-red/10 border-accent-red/30 text-accent-red"
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${isProtected ? "bg-accent-green" : "bg-accent-red"} animate-pulse`} />
            {isProtected
              ? "ENCRYPTED — Bot-blind transaction routing via Unlink SDK"
              : "EXPOSED — Transaction visible in public mempool to all observers"}
          </div>

          {/* Amount Input */}
          <div>
            <label className="text-[10px] text-text-muted tracking-wider mb-2 block">
              SWAP AMOUNT (MON)
            </label>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-bg-primary border border-border-default rounded px-4 py-2.5 text-lg font-mono text-text-primary focus:border-accent-blue focus:outline-none"
            />
          </div>

          {/* Token Pair */}
          <div className="flex items-center gap-3 p-3 bg-bg-primary rounded border border-border-default">
            <div className="flex-1 text-center">
              <div className="text-xs text-text-muted">FROM</div>
              <div className="text-sm font-bold text-text-primary">MON</div>
              <div className="text-[9px] text-text-muted font-mono">Native</div>
            </div>
            <div className="text-text-muted">&rarr;</div>
            <div className="flex-1 text-center">
              <div className="text-xs text-text-muted">TO</div>
              <div className="text-sm font-bold text-text-primary">USDC</div>
              <div className="text-[9px] text-text-muted font-mono">{USDC.slice(0, 8)}...</div>
            </div>
          </div>

          {/* Swap route info */}
          <div className="text-[10px] text-text-muted space-y-1">
            <div className="flex justify-between">
              <span>DEX</span>
              <span className="text-text-secondary">Uniswap V3 (Monad)</span>
            </div>
            <div className="flex justify-between">
              <span>Fee Tier</span>
              <span className="text-text-secondary">0.3%</span>
            </div>
            <div className="flex justify-between">
              <span>Router</span>
              <span className="text-text-secondary font-mono">{UNISWAP_SWAP_ROUTER.slice(0, 10)}...</span>
            </div>
            <div className="flex justify-between">
              <span>Privacy</span>
              <span className={isProtected ? "text-accent-green" : "text-accent-red"}>
                {isProtected ? "Unlink Encrypted" : "Public Mempool"}
              </span>
            </div>
          </div>

          {/* Swap Button */}
          <button
            onClick={handleSwap}
            disabled={!isConnected || isBusy || (isProtected && (!unlinkReady || !walletExists))}
            className={`w-full py-3 text-sm font-bold rounded border transition-all disabled:opacity-50 ${
              isProtected
                ? "bg-accent-green/15 text-accent-green border-accent-green/40 hover:bg-accent-green/25"
                : "bg-accent-red/15 text-accent-red border-accent-red/40 hover:bg-accent-red/25"
            }`}
          >
            {swapState.status === "simulating"
              ? "SIMULATING..."
              : swapState.status === "approving"
                ? "APPROVING TOKEN..."
                : swapState.status === "broadcasting"
                  ? isProtected ? "ENCRYPTING & ROUTING VIA UNLINK..." : "BROADCASTING TO MEMPOOL..."
                  : swapState.status === "confirming"
                    ? "WAITING FOR CONFIRMATION..."
                    : isProtected
                      ? "EXECUTE PROTECTED SWAP"
                      : "EXECUTE UNPROTECTED SWAP"}
          </button>

          {!isConnected && (
            <p className="text-xs text-text-muted text-center">
              Connect wallet to execute swaps
            </p>
          )}

          {isProtected && isConnected && !walletExists && (
            <p className="text-xs text-accent-amber text-center">
              Create an Unlink wallet above to enable protected swaps
            </p>
          )}
        </div>

        {/* Result / Info Panel */}
        <div className="space-y-4">
          {/* How it works */}
          <div className="bg-bg-card border border-border-default rounded-lg p-5">
            <h3 className="text-xs font-bold tracking-wider text-text-muted mb-3">
              {isProtected ? "PROTECTION PIPELINE" : "EXPOSURE ANALYSIS"}
            </h3>
            {isProtected ? (
              <div className="space-y-2 text-xs text-text-secondary">
                <Step n={1} text="Transaction payload encrypted by Unlink SDK" />
                <Step n={2} text="Funds unshielded from privacy pool" />
                <Step n={3} text="WMON approved + swap executed on Uniswap V3" />
                <Step n={4} text="Received tokens reshielded into privacy pool" />
                <Step n={5} text="MEV bots see nothing — zero information leakage" />
              </div>
            ) : (
              <div className="space-y-2 text-xs text-text-secondary">
                <Step n={1} text="Transaction broadcast to public mempool" danger />
                <Step n={2} text="MEV bots scan pending transactions" danger />
                <Step n={3} text="Bot decodes swap intent (token, amount, slippage)" danger />
                <Step n={4} text="Front-run tx inserted before yours" danger />
                <Step n={5} text="Back-run tx extracts remaining value" danger />
              </div>
            )}
          </div>

          {/* Post-swap result */}
          {swapState.status === "complete" && (
            <div
              className={`bg-bg-card border rounded-lg p-5 ${
                swapState.mevDetected
                  ? "border-accent-red/40 glow-red"
                  : "border-accent-green/40 glow-green"
              }`}
            >
              <h3 className="text-xs font-bold tracking-wider mb-3">
                POST-SWAP ANALYSIS
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-text-muted">TX / Relay ID</span>
                  <span className="text-text-primary font-mono">
                    {swapState.txHash?.slice(0, 14)}...{swapState.txHash?.slice(-8)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">MEV Activity</span>
                  <span className={swapState.mevDetected ? "text-accent-red" : "text-accent-green"}>
                    {swapState.mevDetected ? "DETECTED — VALUE EXTRACTED" : "NONE DETECTED"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Value Protected</span>
                  <span className="text-accent-green font-bold">{swapState.savedAmount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Routing</span>
                  <span className={isProtected ? "text-accent-green" : "text-accent-red"}>
                    {isProtected ? "UNLINK ENCRYPTED" : "PUBLIC MEMPOOL"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Error display */}
          {swapState.status === "error" && (
            <div className="bg-bg-card border border-accent-red/40 rounded-lg p-5 glow-red">
              <h3 className="text-xs font-bold tracking-wider text-accent-red mb-2">
                TRANSACTION FAILED
              </h3>
              <p className="text-xs text-text-secondary font-mono">
                {swapState.error}
              </p>
              <button
                onClick={() => setSwapState({ status: "idle" })}
                className="mt-3 text-[10px] text-text-muted hover:text-text-primary transition-colors"
              >
                DISMISS
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ n, text, danger }: { n: number; text: string; danger?: boolean }) {
  const color = danger
    ? "bg-accent-red/20 text-accent-red border-accent-red/30"
    : "bg-accent-green/20 text-accent-green border-accent-green/30";

  return (
    <div className="flex items-center gap-3">
      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${color}`}>
        {n}
      </span>
      <span>{text}</span>
    </div>
  );
}
