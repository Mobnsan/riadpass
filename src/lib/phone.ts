export function whatsappNumber(raw: string): string {
  let digits = raw.replace(/[^0-9]/g, "");
  if (raw.trim().startsWith("+")) return digits.length >= 8 ? digits : "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith("0")) digits = `212${digits.slice(1)}`;
  else if (digits.length === 9 && /^[5-7]/.test(digits)) digits = `212${digits}`;
  return digits.length >= 8 ? digits : "";
}

export function looksLikePhone(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  return /^\+?[0-9\s().-]{6,24}$/.test(value) && value.replace(/[^0-9]/g, "").length >= 6;
}
