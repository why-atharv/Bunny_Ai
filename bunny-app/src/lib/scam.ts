/**
 * Offline red-flag scanner for forwards, SMS and links. Runs instantly with
 * no API key; the AI fact-check (checkFact) adds live Google Search on top.
 */
const RULES: { label: string; re: RegExp }[] = [
  { label: "Asks for an OTP, PIN, CVV or password — no real bank or company ever does", re: /\b(otp|one[\s-]?time\s*pass(word|code)?|upi\s*pin|\bpin\b|cvv|password|passcode)\b/i },
  { label: "KYC / account-blocked threat", re: /\b(kyc|re-?kyc|account\s*(will\s*be\s*)?(blocked|suspended|deactivated|frozen)|pan\s*card\s*(update|link))\b/i },
  { label: "Prize, lottery or free-gift bait", re: /\b(lottery|lucky\s*draw|you\s*(have\s*)?won|winner|jackpot|free\s*(gift|iphone|recharge)|cashback\s*reward|prize)\b/i },
  { label: "Pressure to act fast", re: /\b(urgent(ly)?|immediately|within\s*\d+\s*(hours?|hrs?|minutes?|mins?)|last\s*chance|act\s*now|today\s*only|expires?\s*today)\b/i },
  { label: "Easy-money job or task offer", re: /\b(work\s*from\s*home|part[\s-]?time\s*job|earn\s*(₹|rs\.?|inr)?\s*\d|per\s*day\s*(income|earning)|like\s*(and|&)\s*subscribe\s*task|daily\s*payout|investment\s*(doubl|guarantee))/i },
  { label: "Shortened or disguised link", re: /\b(bit\.ly|tinyurl\.com|t\.ly|cutt\.ly|is\.gd|rb\.gy|shorturl\.at|goo\.gl)\//i },
  { label: "Asks you to install an app or APK", re: /(\.apk\b|download\s*(this|the)\s*app|install\s*(anydesk|teamviewer|quick\s*support)|screen\s*shar)/i },
  { label: "Electricity / bill disconnection threat", re: /\b(electricity|power|gas|connection)\b[^.]{0,40}\b(disconnect|cut)/i },
  { label: "'Forward to everyone' chain message", re: /\b(forward|share)\s*(this\s*)?(to|with)\s*(all|everyone|\d+\s*(people|groups|friends))\b/i },
  { label: "Money request to 'receive' a payment (collect-request scam)", re: /\b(scan|enter\s*(your\s*)?pin)\b[^.]{0,40}\b(receive|get)\s*(the\s*)?(money|payment|refund)/i },
];

export function scamFlags(text: string): string[] {
  const t = text || "";
  return RULES.filter((r) => r.re.test(t)).map((r) => r.label);
}
