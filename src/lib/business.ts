export const BUSINESS = {
  brand: "RiadPass",
  country: "Morocco",
  city: "Marrakech",
  legalName: process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME ?? "",
  address: process.env.NEXT_PUBLIC_BUSINESS_ADDRESS ?? "",
  registration: process.env.NEXT_PUBLIC_BUSINESS_REGISTRATION ?? "",
  email: process.env.NEXT_PUBLIC_BUSINESS_EMAIL ?? "",
  cndp: process.env.NEXT_PUBLIC_BUSINESS_CNDP ?? "",
};

export const SUBPROCESSORS = [
  { name: "Cloudflare, Inc.", role: "Hosting of the app, network security, and privacy-friendly visit statistics without cookies", where: "Global network; company in the United States" },
  { name: "Neon (Databricks, Inc.)", role: "Database that stores accounts and guest forms", where: "Frankfurt, Germany (EU)" },
  { name: "Neon Object Storage", role: "Storage of the property photos that managers upload", where: "Frankfurt, Germany (EU)" },
  { name: "Google LLC", role: "Optional “Sign in with Google” for staff", where: "United States" },
  { name: "Email provider (Resend, Brevo or Cloudflare Email)", role: "Delivery of sign-in and password codes, only when email codes are turned on", where: "European Union or United States, depending on the provider" },
] as const;
