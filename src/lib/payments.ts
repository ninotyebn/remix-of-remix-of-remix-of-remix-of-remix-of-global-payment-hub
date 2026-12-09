export type Country = { code: string; name: string; currency: string; methods: string[] };

export const COUNTRIES: Country[] = [
  { code: "KE", name: "Kenya", currency: "KES", methods: ["M-Pesa", "Airtel Money", "Paybill", "Till number", "Card", "Airtime", "Bank transfer"] },
  { code: "TZ", name: "Tanzania", currency: "TZS", methods: ["M-Pesa", "Tigo Pesa", "Airtel Money", "HaloPesa", "Card", "Airtime"] },
  { code: "UG", name: "Uganda", currency: "UGX", methods: ["MTN MoMo", "Airtel Money", "Card", "Airtime", "Bank transfer"] },
  { code: "RW", name: "Rwanda", currency: "RWF", methods: ["MTN MoMo", "Airtel Money", "Card"] },
  { code: "NG", name: "Nigeria", currency: "NGN", methods: ["Card", "Bank transfer", "USSD", "Opay", "Airtime"] },
  { code: "GH", name: "Ghana", currency: "GHS", methods: ["MTN MoMo", "Vodafone Cash", "AirtelTigo Money", "Card"] },
  { code: "ZA", name: "South Africa", currency: "ZAR", methods: ["Card", "Instant EFT", "SnapScan", "Bank transfer"] },
  { code: "ZM", name: "Zambia", currency: "ZMW", methods: ["MTN MoMo", "Airtel Money", "Zamtel Kwacha", "Card"] },
  { code: "US", name: "United States", currency: "USD", methods: ["Card", "ACH", "Apple Pay", "Google Pay"] },
  { code: "GB", name: "United Kingdom", currency: "GBP", methods: ["Card", "Faster Payments", "Apple Pay"] },
  { code: "EU", name: "Eurozone", currency: "EUR", methods: ["Card", "SEPA", "iDEAL", "Apple Pay"] },
];

export const CURRENCIES = Array.from(new Set(COUNTRIES.map((c) => c.currency)));

/** Payouts and withdrawals need a verified account; pay-ins work in sandbox for everyone. */
export function canMoveMoneyOut(status: string | null | undefined): boolean {
  return status === "verified";
}

export function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}
