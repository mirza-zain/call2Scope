import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How WARelay processes WhatsApp Cloud API webhooks, stores order data in PostgreSQL, and handles user data deletion requests.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs font-mono text-subtle">
            Effective date: January 1, 2027 · WARelay
          </p>
        </div>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            1. Overview
          </h2>
          <p>
            WARelay (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) provides
            a multi-tenant WhatsApp checkout API and voice-note intake tool for
            businesses. This Privacy Policy explains how we collect, process,
            store, and protect information received through our website, API,
            and the Meta WhatsApp Cloud API.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            2. Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-foreground">Merchant account data:</strong>{" "}
              business name, email address, securely hashed password (bcrypt),
              WhatsApp Business number, owner alert number, Meta Phone Number ID
              / WABA ID, and payment instructions configured in your dashboard.
            </li>
            <li>
              <strong className="text-foreground">API &amp; order data:</strong>{" "}
              cart items, currency, calculated subtotals, short order codes
              (`ORD-XXXX`), delivery addresses, and customer notes submitted via
              our API or WhatsApp messages.
            </li>
            <li>
              <strong className="text-foreground">
                WhatsApp Cloud API webhook events:
              </strong>{" "}
              sender phone numbers, text message bodies related to active
              orders, image media IDs submitted as payment proof, and voice
              notes and transcripts submitted for project intake.
            </li>
            <li>
              <strong className="text-foreground">Waitlist data:</strong> name,
              email address, optional WhatsApp number, and workflow selection
              when joining the waitlist.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            3. How We Process WhatsApp Messages
          </h2>
          <p>
            Inbound webhook payloads from Meta are verified using HMAC-SHA256
            (`X-Hub-Signature-256`) and processed solely to match order codes,
            record delivery addresses, attach payment-proof references, send
            order status alerts to the merchant owner, and notify customers when
            an order is approved or rejected. In voice brief mode, audio is sent
            to Groq for transcription; the transcript and follow-up conversation
            are sent to Groq to generate replies and structured briefs. The
            conversation transcript and completed brief are stored for the
            business owner. We do not sell WhatsApp message data or use it for
            third-party advertising.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            4. Data Storage &amp; Security
          </h2>
          <p>
            Application and order records are stored in managed PostgreSQL
            (Neon Serverless PostgreSQL). Passwords are hashed using bcrypt, API
            keys are stored exclusively as SHA-256 hashes (never in plaintext),
            voice conversations and completed briefs are associated with their
            tenant, and tenant queries are strictly isolated by authenticated
            `tenant_id`. Access tokens and secrets are never logged.
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed" id="data-deletion">
          <h2 className="text-base font-semibold text-foreground">
            5. Data Retention &amp; Deletion Requests
          </h2>
          <p>
            We retain merchant and order records only while your account is
            active or as needed to operate the service. To request export or
            permanent deletion of your account data or any customer WhatsApp
            order record, email us at{" "}
            <a
              href="mailto:mirzazain269@gmail.com"
              className="text-accent hover:text-accent-hover underline underline-offset-4"
            >
              mirzazain269@gmail.com
            </a>{" "}
            with the email address or phone number associated with your request.
            Verified deletion requests are completed within 7 business days.
            <a
              href="https://warelayy.vercel.app/privacy#data-deletion"
              target="_blank"
              rel="noreferrer"
              className="text-accent hover:text-accent-hover underline underline-offset-4 mt-1"
            >
              https://warelayy.vercel.app/privacy#data-deletion
            </a>
          </p>
        </section>

        <section className="space-y-3 text-sm text-muted leading-relaxed">
          <h2 className="text-base font-semibold text-foreground">
            6. Contact
          </h2>
          <p>
            Questions about this policy can be sent to{" "}
            <a
              href="mailto:mirzazain269@gmail.com"
              className="text-accent hover:text-accent-hover underline underline-offset-4"
            >
              mirzazain269@gmail.com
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
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}