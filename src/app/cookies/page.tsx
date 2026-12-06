import { LegalPage } from "@/components/legal";

export const metadata = { title: "Cookie policy" };

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie policy"
      intro="RiadPass uses only what it needs to work. No advertising, no tracking, no cookies from other companies."
      updated="6 December 2026"
      sections={[
        {
          title: "Cookies we use",
          body: [
            "Signing in: keeps staff signed in while they use RiadPass, for the browser session or up to 30 days if they choose “keep me signed in”.",
            "Security: short-lived cookies, lasting a few minutes, that protect signing in with Google or Facebook and resetting a password.",
          ],
        },
        { title: "Do we need your consent?", body: "No. These cookies are strictly necessary for the service you ask for, so the law does not require consent for them. We never use them to follow you or show you advertising." },
        { title: "Data kept on your device", body: "Your browser can keep what a guest has typed in their form until it is sent, so nothing is lost if the page reloads, and it remembers that you closed the cookie notice. This stays on your device." },
        { title: "Visit statistics", body: "Our host, Cloudflare, counts page visits in a privacy-friendly way that uses no cookies and does not identify or follow you." },
        { title: "Fonts and images", body: "Fonts and images are served by RiadPass itself, so no other company learns that you visited." },
        { title: "Turning cookies off", body: "You can block or delete cookies in your browser settings. Guests can still fill in their form, but staff cannot stay signed in without cookies." },
      ]}
    />
  );
}
