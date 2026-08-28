import { formatMoney } from "@/lib/money";

export function Money({
  amount,
  currency,
  className = "",
}: {
  amount: bigint | number | string;
  currency: string;
  className?: string;
}) {
  return (
    <span className={`font-medium tabular-nums ${className}`}>
      {formatMoney(amount, currency)}
    </span>
  );
}
