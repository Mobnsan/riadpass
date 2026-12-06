export const BUSINESS = {
  brand: "RiadPass",
  country: "Morocco",
  city: "Marrakech",
  legalName: process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME ?? "fromza web agency",
  address: process.env.NEXT_PUBLIC_BUSINESS_ADDRESS ?? "",
  registration: process.env.NEXT_PUBLIC_BUSINESS_REGISTRATION ?? "",
  email: process.env.NEXT_PUBLIC_BUSINESS_EMAIL ?? "",
  phone: process.env.NEXT_PUBLIC_BUSINESS_PHONE ?? "+212 776-379147",
  cndp: process.env.NEXT_PUBLIC_BUSINESS_CNDP ?? "",
};

export const SUBPROCESSORS = [
  { name: "Hosting provider", role: "Runs the app and protects it against attacks", where: "European Union and worldwide network" },
  { name: "Data storage provider", role: "Stores accounts, guest forms and property photos", where: "European Union" },
  { name: "Google LLC", role: "Optional “Continue with Google” for managers", where: "United States" },
  { name: "Meta Platforms Ireland Ltd.", role: "Optional “Continue with Facebook” for managers", where: "Ireland (EU); Meta in the United States" },
  { name: "Email delivery provider", role: "Delivery of sign-in and password codes", where: "European Union or United States" },
] as const;

export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}
