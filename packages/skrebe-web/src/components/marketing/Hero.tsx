import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { WordmarkWithFlag } from "@/components/icons/WordmarkWithFlag";

export function Hero() {
  return (
    <section className="px-6 py-16 md:py-24">
      <div className="mx-auto max-w-4xl text-center">
        <div className="mb-10 flex justify-center">
          <WordmarkWithFlag accent="Papia" word="Studio" size={56} />
        </div>
        <h1 className="text-5xl font-semibold tracking-tight text-foreground md:text-7xl">
          Bu ta papia. Nu ta skrebe.
        </h1>
        <p className="mt-6 text-lg text-foreground-muted">
          Tools for Cape Verdean Kriolu — speech, writing, and code.
        </p>
        <div className="mt-10">
          <Button asChild>
            <Link href="/skrebe">Open Skrebe</Link>
          </Button>
        </div>
      </div>

      <div className="mx-auto mt-16 max-w-5xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        <Image
          src="/images/skrebe-demo.png"
          alt="Skrebe bilingual translation editor interface"
          width={1440}
          height={900}
          className="w-full object-cover"
        />
      </div>
    </section>
  );
}
