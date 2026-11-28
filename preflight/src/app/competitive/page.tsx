import type { Metadata } from "next";
import Link from "next/link";
import CompetitiveWorkspace from "./workspace";

export const metadata: Metadata = {
  title: "Competitive Intelligence | Preflight",
  description: "Compare your website with real competitors using Lighthouse, public page evidence, and AI recommendations.",
};

export default async function CompetitivePage({ searchParams }: {
  searchParams: Promise<{ reportId?: string; run?: string }>;
}) {
  const query = await searchParams;
  return (
    <main className="app-screen font-sans">
      <header className="border-b border-slate-700 bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="text-lg font-bold">Preflight</Link>
          <Link href={typeof query.reportId === "string" && /^[\w-]{10}$/.test(query.reportId) ? `/report/${query.reportId}` : "/"} className="text-sm font-semibold text-cyan-300 hover:underline">
            {query.reportId ? "Back to report" : "Back to Preflight"}
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Competitive Intelligence</h1>
        <p className="mt-3 max-w-2xl text-slate-300">Find relevant competitors, compare their public websites, and see where yours can improve.</p>
        <CompetitiveWorkspace initialReportId={query.reportId} initialRunId={query.run}/>
      </div>
    </main>
  );
}
