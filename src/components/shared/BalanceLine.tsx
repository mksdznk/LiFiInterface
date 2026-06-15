"use client";

import { formatUnits } from "viem";
import { cn } from "@/lib/utils";

/**
 * One-line wallet balance for a "pay" token, with a one-tap "Max". Turns red
 * when the typed amount exceeds the balance so the reason a transaction is
 * blocked is visible right where the amount is entered. Shared across every
 * protocol interaction panel for a consistent look and behaviour.
 */
export function BalanceLine({
  show,
  isLoading,
  balance,
  decimals,
  symbol,
  insufficient,
  onMax,
  className,
}: {
  /** Whether to render at all (e.g. wallet connected and a token chosen). */
  show: boolean;
  isLoading: boolean;
  balance?: bigint;
  decimals?: number;
  symbol?: string;
  insufficient: boolean;
  /** Fills the amount with the full balance; omit to hide "Max". */
  onMax?: () => void;
  className?: string;
}) {
  if (!show) return null;
  if (isLoading || balance === undefined || decimals === undefined) {
    return (
      <p className={cn("mt-1 text-xs text-muted-foreground", className)}>
        Checking balance…
      </p>
    );
  }
  return (
    <div className={cn("mt-1 flex items-center gap-2 text-xs", className)}>
      <span
        className={insufficient ? "text-destructive" : "text-muted-foreground"}
      >
        Balance: {formatBalance(balance, decimals)} {symbol}
      </span>
      {onMax && balance > BigInt(0) && (
        <button
          type="button"
          onClick={onMax}
          className="font-medium text-[var(--protocol-accent)] hover:underline"
        >
          Max
        </button>
      )}
    </div>
  );
}

/** Friendly, trimmed rendering of a raw on-chain balance. */
function formatBalance(raw: bigint, decimals: number): string {
  const value = Number(formatUnits(raw, decimals));
  if (value === 0) return "0";
  const maxFrac = value < 1 ? 6 : value < 1000 ? 4 : 2;
  return value.toLocaleString("en-US", { maximumFractionDigits: maxFrac });
}
