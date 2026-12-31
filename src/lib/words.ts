const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) { parts.push(ONES[Math.floor(n / 100)], "Hundred"); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)]); n %= 10; }
  if (n > 0) parts.push(ONES[n]);
  return parts.join(" ");
}

/** Whole number in Indian grouping (crore / lakh / thousand). */
function indian(n: number): string {
  if (n >= 10000000) {
    const rest = n % 10000000;
    return [indian(Math.floor(n / 10000000)), "Crore", rest ? indian(rest) : ""].filter(Boolean).join(" ");
  }
  const parts: string[] = [];
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (lakh) parts.push(below1000(lakh), "Lakh");
  if (thousand) parts.push(below1000(thousand), "Thousand");
  if (n) parts.push(below1000(n));
  return parts.join(" ");
}

/** 1234.5 -> "Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only" */
export function rupeesInWords(amount: number): string {
  const total = Math.round(Math.max(amount, 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  if (total === 0) return "Rupees Zero Only";
  const r = rupees ? indian(rupees) : "";
  const p = paise ? `${below1000(paise)} Paise` : "";
  return `Rupees ${[r, p].filter(Boolean).join(" and ")} Only`;
}
