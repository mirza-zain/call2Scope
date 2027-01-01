import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Integration Manual",
  description:
    "5-minute quickstart, copy-paste checkout snippets (JS/Next.js, HTML, cURL, Python), API reference, WhatsApp webhook flow, and troubleshooting FAQ for WARelay.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    title: "Integration Manual | WARelay",
    description:
      "5-minute quickstart, copy-paste checkout snippets, API reference, and WhatsApp webhook flow for WARelay.",
    url: "/docs",
  },
};

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
