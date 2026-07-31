import type { Metadata } from "next";
import Link from "next/link";
import { CONTAINER, GUTTER, MUTED_LINK } from "@/components/marketing/content";
import { Eyebrow } from "@/components/marketing/primitives/Eyebrow";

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
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-3 text-lg font-semibold text-primary">
              Local-First Storage
            </div>
            <p className="text-sm leading-relaxed text-foreground-muted">
              All document drafts, bundles, and user collections are persisted
              in your browser&apos;s IndexedDB or local filesystem directory
              handle. No content is synced to remote databases without your
              action.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-3 text-lg font-semibold text-primary">
              BYOK (Bring Your Own Key)
            </div>
            <p className="text-sm leading-relaxed text-foreground-muted">
              AI requests for translation and proofreading stream directly from
              your browser to model providers (Gemini, Anthropic, OpenAI). Your
              API keys remain stored in local encrypted state.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-3 text-lg font-semibold text-primary">
              Zero Usage Telemetry
            </div>
            <p className="text-sm leading-relaxed text-foreground-muted">
              We do not track document content, keystrokes, or user behavior
              analytics. Authentication is managed via Clerk with telemetry
              disabled for clean, private sessions.
            </p>
          </div>
        </div>

        {/* Detailed Sections */}
        <article className="max-w-3xl space-y-10 text-foreground">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-foreground">
              1. Local Storage Architecture
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              When you edit documents in Skrebe, manage vocabulary in the
              Workbench, or import glossary presets, all storage operations
              write to standard Web APIs (IndexedDB via Dexie.js or File System
              Access API handles). Your work remains strictly under your control
              on your machine.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-foreground">
              2. AI Model Provider Connections
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              When you invoke AI translation or proofreading, requests are
              dispatched directly to the chosen provider&apos;s official API
              endpoints. Papia Studio does not sit as a man-in-the-middle proxy
              for your AI requests. Please refer to your respective
              provider&apos;s privacy policy (e.g., Google Cloud Vertex/Gemini
              Privacy, Anthropic Commercial Privacy) for details on their data
              processing standards.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-foreground">
              3. Account & Authentication
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              Optional sign-in features use Clerk for session management. Clerk
              processes authentication tokens required for identity
              verification. We disable optional client-side tracking telemetry
              to ensure clean, private user sessions.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-foreground">
              4. Data Control & Right to Erasure
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              Because your data is stored locally, you maintain complete
              ownership. You can export your dictionaries, download document
              bundles as standard Markdown/JSON, or clear your browser data at
              any time to instantly erase all local state.
            </p>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="mb-3 text-xl font-semibold text-foreground">
              5. Open Source Transparency
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              Papia Studio is open source software. You can inspect our security
              model, dependency chain, and codebase on{" "}
              <a
                href="https://github.com/deznode/papia-studio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-foreground"
              >
                GitHub
              </a>
              .
            </p>
          </section>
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
