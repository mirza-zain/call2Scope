import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service governing your use of WARelay.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
      <header className="border-b border-border/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-foreground"
          >
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span>WARelay</span>
          </Link>
          <div className="flex items-center gap-5 text-sm text-muted">
            <Link href="/docs" className="hover:text-foreground transition-colors">
              Docs
            </Link>
            <Link href="/login" className="hover:text-foreground transition-colors">
              Log in
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="pb-8 border-b border-border">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs font-mono text-subtle">
            Effective date: January 1, 2027 · WARelay
          </p>
        </div>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            1. Acceptance of Terms
          </h2>
          <p>
            By creating a WARelay account or calling our APIs, you agree to
            these Terms of Service and our{" "}
            <Link
              href="/privacy"
              className="text-accent hover:text-accent-hover underline underline-offset-4"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            2. Account &amp; API Key Security
          </h2>
          <p>
            You are responsible for safeguarding your login credentials and live
            API keys (`c2s_live_...`). If a key is compromised, rotate it
            immediately from your dashboard Settings tab. All activity
            performed using your credentials is your responsibility.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            3. Acceptable Use &amp; Meta Compliance
          </h2>
          <p>
            You must comply with Meta&apos;s WhatsApp Business Messaging Policy
            and Commerce Policy. You may not use WARelay to send unsolicited
            spam, fraudulent payment requests, or illegal content. Accounts
            violating these rules may be suspended without notice.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            4. Trials, Billing &amp; Suspension
          </h2>
          <p>
            New workspaces receive a 5-day free trial. For a limited time, new
            accounts also receive 50% off their first month (the promotional
            discount shown in the dashboard). Unpaid accounts after the trial
            period may receive `402` or `403` API responses until reactivated.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            5. Limitation of Liability
          </h2>
          <p>
            WARelay is provided &ldquo;as is&rdquo; without warranties of any
            kind. Because WARelay routes orders and payment proofs directly
            between your storefront and your customers on WhatsApp, merchants
            remain solely responsible for verifying incoming funds before
            fulfilling orders.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            6. Contact
          </h2>
          <p>
            For questions regarding these terms, contact{" "}
            <a
              href="mailto:support@warelay.app"
              className="text-accent hover:text-accent-hover underline underline-offset-4"
            >
              support@warelay.app
            </a>
            .
          </p>
        </section>
      </main>

      <footer className="border-t border-border/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 flex items-center justify-between text-xs text-subtle">
          <span>WARelay</span>
          <div className="flex items-center gap-5">
            <Link href="/docs" className="hover:text-foreground transition-colors">
              Docs
            </Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
