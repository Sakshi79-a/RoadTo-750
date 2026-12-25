const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export const rupees = (n: number) => `₹${inr.format(Math.round(n))}`;

/** ₹45 lakh, ₹1.2 crore. Falls back to full digits below a lakh. */
export function rupeesShort(n: number): string {
  const trim = (x: number) => String(Number(x.toFixed(x < 10 ? 1 : 0)));
  if (n >= 1e7) return `₹${trim(n / 1e7)} crore`;
  if (n >= 1e5) return `₹${trim(n / 1e5)} lakh`;
  return rupees(n);
}
