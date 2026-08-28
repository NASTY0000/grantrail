export type Currency = "NGN" | "USD";

export function toMinor(major: number | string, _currency: Currency): bigint {
  const n = typeof major === "string" ? Number(major.replace(/,/g, "")) : major;
  if (!Number.isFinite(n) || n < 0) {
    throw new Error("Invalid amount");
  }
  return BigInt(Math.round(n * 100));
}

export function fromMinor(minor: bigint | number | string): number {
  const v = typeof minor === "bigint" ? Number(minor) : Number(minor);
  return v / 100;
}

export function formatMoney(
  minor: bigint | number | string,
  currency: string,
): string {
  const value = fromMinor(minor);
  try {
    return new Intl.NumberFormat(currency === "NGN" ? "en-NG" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function sumMinor(values: Array<bigint | number | string>): bigint {
  return values.reduce<bigint>((acc, v) => acc + BigInt(v), 0n);
}

export function asBigInt(v: bigint | number | string): bigint {
  return typeof v === "bigint" ? v : BigInt(v);
}
