import { createHash, randomBytes, randomInt } from "node:crypto";

export function newLinkToken(): string {
  return randomBytes(18).toString("base64url");
}

export function newReferenceCode(propertyName: string): string {
  const letters = propertyName
    .normalize("NFD")
    .replace(/[^A-Za-z\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !["riad", "the", "hotel", "maison", "la", "le"].includes(w.toLowerCase()))
    .map((w) => w[0].toUpperCase())
    .join("")
    .padEnd(2, "R")
    .slice(0, 2);
  return `${letters}-${randomInt(1000, 10000)}`;
}

export function hashIp(ip: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}
