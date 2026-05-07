import Link from "next/link";
import { Button } from "@/components/ui/Button";

export function Hero() {
  return (
    <section className="px-6 py-16 md:py-24">
      <div className="mx-auto max-w-4xl text-center">
        <h1 className="text-5xl font-semibold tracking-tight text-foreground md:text-7xl">
          Bu ta papia. Nu ta skrebe.
        </h1>
        {/* Optional second Kriolu line — populated after Wave 4 ALUPEC review */}
        <p className="mt-6 text-lg text-foreground-muted">
          Tools for Cape Verdean Kriolu — speech, writing, and code.
        </p>
        <div className="mt-10">
          <Button asChild>
            <Link href="/skrebe">Open Skrebe</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
