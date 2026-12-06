import "server-only";
import { headers } from "next/headers";
import { ipFromHeaders } from "./forwarded";

export async function clientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}
