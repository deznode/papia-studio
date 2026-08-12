import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { CONTAINER, GUTTER, MUTED_LINK } from "@/components/marketing/content";
import { CtaLink } from "@/components/marketing/primitives/CtaLink";
import { Eyebrow } from "@/components/marketing/primitives/Eyebrow";
import { REPO_URL } from "@/lib/docs/links";

/** Body copy shared by the cards and the numbered sections. */
const PROSE = "text-sm leading-relaxed text-foreground-muted";

/** The three posture claims, shown as cards above the detailed policy. */
const PILLARS: { title: string; body: string }[] = [
  {
    title: "Local-First Storage",
    body: "All document drafts, bundles, and user collections are persisted in your browser's IndexedDB or local filesystem directory handle. No content is synced to remote databases without your action.",
  },
  {
    title: "BYOK (Bring Your Own Key)",
    body: "AI requests for translation and proofreading are relayed by a Papia Studio API route to the provider you chose (Gemini, Anthropic, OpenAI). Your key is stored in your browser's local storage, forwarded in-request, and never persisted on our servers.",
  },
  {
    title: "No Content Analytics",
    body: "We do not track document content, keystrokes, or user behavior analytics. Optional sign-in uses Clerk, with its client-side telemetry disabled.",
  },
];

/**
 * The policy body. Section numbers are derived from array order — adding or
 * reordering a section is a one-line content edit, never a renumbering pass.
 */
const SECTIONS: { heading: string; body: ReactNode }[] = [
  {
    heading: "Local Storage Architecture",
    body: "When you edit documents in Skrebe, manage vocabulary in the Workbench, or import glossary presets, all storage operations write to standard Web APIs (IndexedDB via Dexie.js or File System Access API handles). Your work remains strictly under your control on your machine.",
  },
  {
    heading: "AI Model Provider Connections",
    body: "When you invoke AI translation or proofreading, the text you selected is sent to a Papia Studio API route, which forwards it to your chosen provider's official endpoint and returns the result. Your API key rides along on that same request so the server can authenticate as you. Neither your document text nor your key is persisted on our servers — they exist only for the duration of the request. Please refer to your respective provider's privacy policy (e.g., Google Cloud Vertex/Gemini Privacy, Anthropic Commercial Privacy) for details on their data processing standards.",
  },
  {
    heading: "API Key Storage",
    body: "Your API key is saved in your browser's local storage on the device where you entered it. It is not encrypted at rest, so anyone with access to your browser profile can read it — prefer a scoped, revocable key, and remove it from Settings when working on a shared machine. Clearing your browser data deletes it.",
  },
  {
    heading: "Account & Authentication",
    body: "Optional sign-in features use Clerk for session management. Clerk processes authentication tokens required for identity verification. We disable Clerk's client-side telemetry; Clerk's own server-side SDK may still report anonymous usage metrics to Clerk, governed by their privacy policy.",
  },
  {
    heading: "Data Control & Right to Erasure",
    body: "Because your data is stored locally, you maintain complete ownership. You can export your dictionaries, download document bundles as standard Markdown/JSON, or clear your browser data at any time to instantly erase all local state.",
  },
  {
    heading: "Open Source Transparency",
    body: (
      <>
        Papia Studio is open source software. You can inspect our security
        model, dependency chain, and codebase on{" "}
        <CtaLink
          href={REPO_URL}
          variant="text"
          className="font-normal underline"
        >
          GitHub
        </CtaLink>
        .
      </>
    ),
  },
];

export const metadata: Metadata = {
  title: "Privacy & Security Policy — Papia Studio",
  description:
    "Learn about Papia Studio's local-first IndexedDB storage posture, zero tracking telemetry, and BYOK API key privacy architecture.",
  openGraph: {
    title: "Privacy & Security Policy — Papia Studio",
    description:
      "Local-first IndexedDB storage posture, zero tracking telemetry, and BYOK API key privacy architecture.",
    siteName: "Papia Studio",
    type: "website",
  },
};

export default function PrivacyPage() {
  return (
    <div className="py-12 md:py-20">
      <div className={`${CONTAINER} ${GUTTER}`}>
        {/* Header Section */}
        <header className="mb-12 max-w-3xl">
          <Eyebrow>Security & Governance</Eyebrow>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Privacy & Security Posture
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-foreground-muted">
            Papia Studio is built on a <strong>local-first</strong> foundation.
            Your documents, custom dictionaries, and translation memories remain
            stored strictly inside your browser. We do not track your activity,
            sell your data, or store your text on central application servers.
          </p>
        </header>

        {/* Feature Cards Grid */}
        <div className="mb-16 grid gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-xl border border-border bg-card p-6 shadow-sm"
            >
              <div className="mb-3 text-lg font-semibold text-primary">
                {pillar.title}
              </div>
              <p className={PROSE}>{pillar.body}</p>
            </div>
          ))}
        </div>

        {/* Detailed Sections */}
        <article className="max-w-3xl space-y-10 text-foreground">
          {SECTIONS.map((section, i) => (
            <section
              key={section.heading}
              className={
                i === SECTIONS.length - 1 ? "border-t border-border pt-6" : ""
              }
            >
              <h2 className="mb-3 text-xl font-semibold text-foreground">
                {i + 1}. {section.heading}
              </h2>
              <p className={PROSE}>{section.body}</p>
            </section>
          ))}
        </article>

        {/* Back Link */}
        <div className="mt-12">
          <Link
            href="/"
            className={`${MUTED_LINK} inline-flex items-center text-sm font-medium`}
          >
            ← Back to Papia Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
