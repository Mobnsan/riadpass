import { LegalPage } from "@/components/legal";

export const metadata = { title: "Cookie policy" };

const COOKIES = [
  { name: "rp_session", purpose: "Keeps a staff member signed in", length: "15 minutes, renewed while you use RiadPass" },
  { name: "rp_refresh", purpose: "Renews the sign-in; with “keep me signed in” it lasts across browser restarts", length: "Until the browser closes (at most 12 hours), or 30 days" },
  { name: "rp_google", purpose: "Protects “Sign in with Google” against forged requests", length: "10 minutes" },
  { name: "rp_reset", purpose: "Lets you choose a new password after proving who you are", length: "10 minutes" },
  { name: "rp_reset_code", purpose: "Remembers which email a password code was sent to", length: "15 minutes" },
  { name: "rp_verify_later", purpose: "Lets you continue when a confirmation email could not be sent", length: "1 day" },
];

const STORAGE = [
  { name: "Guest form draft", purpose: "Keeps what a guest typed if the page reloads, on their own phone only", length: "Until the form is sent" },
  { name: "rp_cookie_notice", purpose: "Remembers that you closed the cookie notice", length: "Until you clear your browser data" },
];

function Table({ rows }: { rows: { name: string; purpose: string; length: string }[] }) {
  return (
    <div className="legal-scroll">
      <table className="legal-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Why</th><th scope="col">How long</th></tr></thead>
        <tbody>
          {rows.map((c) => <tr key={c.name}><td className="mono">{c.name}</td><td>{c.purpose}</td><td>{c.length}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie policy"
      intro="RiadPass uses only what it needs to work. No advertising, no tracking, no cookies from other companies."
      updated="5 December 2026"
      sections={[
        { title: "Cookies we use", body: <><p>All of these are strictly necessary: without them you could not sign in safely. The law does not require consent for them, but we list them so you know.</p><Table rows={COOKIES} /></> },
        { title: "Data kept in your browser", body: <Table rows={STORAGE} /> },
        { title: "Visit statistics", body: "Our host, Cloudflare, counts page visits in a privacy-friendly way that uses no cookies and does not identify or follow you." },
        { title: "Fonts and images", body: "Fonts and images are served by RiadPass itself, so no other company learns that you visited." },
        { title: "Turning cookies off", body: "You can block or delete cookies in your browser settings. Guests can still fill in their form, but staff cannot stay signed in without cookies." },
      ]}
    />
  );
}
