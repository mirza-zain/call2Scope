import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "API Reference",
  description:
    "Integrate WARelay in 5 minutes: create WhatsApp checkout sessions, approve orders via WhatsApp commands, and complete Meta setup.",
  alternates: {
    canonical: "/doc",
  },
  openGraph: {
    title: "API Reference | WARelay",
    description:
      "Integrate WARelay in 5 minutes: create WhatsApp checkout sessions, approve orders via WhatsApp commands, and complete Meta setup.",
    url: "/doc",
  },
};

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
