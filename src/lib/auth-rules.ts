export const MIN_PASSWORD_LENGTH = 10;

const COMMON = [
  "password", "motdepasse", "azerty", "qwerty", "abcdef", "123456", "234567", "987654", "111111", "000000",
  "iloveyou", "welcome", "bienvenue", "admin", "letmein", "marrakech", "maroc", "morocco", "soleil", "changeme",
];

export function isWeakPassword(password: string, personal: string[] = []): boolean {
  const lower = password.toLowerCase();
  const core = lower.replace(/[^a-z0-9]/g, "");
  if (new Set(lower).size < 4) return true;
  if (/^(0123456789|1234567890|9876543210|abcdefghij|qwertyuiop|azertyuiop)/.test(core)) return true;
  if (COMMON.some((w) => core.startsWith(w) && core.length - w.length <= 4)) return true;
  return personal.some((p) => {
    const value = p.toLowerCase().split("@")[0].replace(/[^a-z0-9]/g, "");
    return value.length >= 4 && core.startsWith(value) && core.length - value.length <= 4;
  });
}
