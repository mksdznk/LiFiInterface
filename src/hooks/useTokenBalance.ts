"use client";

import { parseUnits } from "viem";
import { useAccount, useConfig } from "wagmi";
import { getBalance, readContract } from "@wagmi/core";
import { useQuery } from "@tanstack/react-query";
import type { SupportedChainId } from "@/lib/wagmi";

/**
 * Shared wallet-balance reader for the protocol interaction panels. Reads the
 * connected wallet's balance of the "pay" token so each flow can refuse to send
 * a user into a transaction they can't afford — before any wallet signing.
 *
 * Works for both ERC-20 tokens (via `balanceOf`) and the chain's native coin
 * (the SDKs use a zero/0xEee… sentinel address). It is deliberately fail-open:
 * with no address, token, or chain it simply doesn't run, so a flow that can't
 * resolve its token is never wrongly blocked.
 */

const NATIVE_SENTINELS = new Set([
  "0x0000000000000000000000000000000000000000",
  "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
]);

const BALANCE_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

export function isNativeToken(token?: string): boolean {
  return !!token && NATIVE_SENTINELS.has(token.toLowerCase());
}

export function useTokenBalance({
  token,
  chainId,
  enabled = true,
}: {
  /** The "pay" token's contract address (or a native sentinel). */
  token?: string;
  chainId?: number;
  /** Extra gate, e.g. only fetch while the form is editable. */
  enabled?: boolean;
}) {
  const { address } = useAccount();
  const config = useConfig();

  const ready =
    Boolean(address) && Boolean(token) && Boolean(chainId) && enabled;

  return useQuery({
    queryKey: ["wallet-token-balance", chainId, token?.toLowerCase(), address],
    enabled: ready,
    staleTime: 15_000,
    queryFn: async (): Promise<bigint> => {
      // `ready` guarantees a concrete chainId here; cast to the config's union.
      const id = chainId as SupportedChainId;
      if (isNativeToken(token)) {
        const res = await getBalance(config, {
          address: address as `0x${string}`,
          chainId: id,
        });
        return res.value;
      }
      return (await readContract(config, {
        address: token as `0x${string}`,
        abi: BALANCE_ABI,
        functionName: "balanceOf",
        args: [address as `0x${string}`],
        chainId: id,
      })) as bigint;
    },
  });
}

/**
 * True when a typed amount is strictly more than the wallet holds. Fail-open:
 * an unknown balance/decimals, or an unparseable amount, never reports "over".
 */
export function exceedsBalance(
  amount: string,
  decimals: number | undefined,
  balance: bigint | undefined,
): boolean {
  if (balance === undefined || decimals === undefined) return false;
  if (!/^\d*\.?\d*$/.test(amount) || Number(amount) <= 0) return false;
  try {
    return parseUnits(amount, decimals) > balance;
  } catch {
    return false;
  }
}
