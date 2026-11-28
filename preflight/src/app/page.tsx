"use client";
import {useState} from "react";
export default function Home(){
 const [url,setUrl]=useState("");const [tone,setTone]=useState("Friendly");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [step,setStep]=useState(0);
 async function submit(e:React.FormEvent){e.preventDefault();setError("");setBusy(true);setStep(0);
  const stages=[5000,9000,5000];let timers=stages.map((t,i)=>setTimeout(()=>setStep(i+1),t));
  try{const r=await fetch("/api/scan",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({url,tone})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Scan failed");window.location.href=`/report/${j.id}`;}
  catch(e:any){setError(e.message||"Something went wrong.");setBusy(false);timers.forEach(clearTimeout);}
 }
 return <main className="mx-auto max-w-6xl px-6 py-10 md:py-16">
  <nav className="flex items-center justify-between"><a href="/" className="text-xl font-black tracking-tight">✳ PREFLIGHT</a><span className="text-xs text-slate-400">LAUNCH DAY PARIS · TEST MODE</span></nav>
  <section className="grid gap-12 py-20 md:grid-cols-[1.2fr_.8fr] md:items-center">
   <div><p className="mb-5 text-sm font-bold uppercase tracking-[.25em] text-cyan-300">Your launch deserves a clean runway</p><h1 className="max-w-3xl text-5xl font-black leading-[1.04] tracking-tight md:text-7xl">Launch day? Check your site first.</h1><p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">Preflight scans your site for accessibility, SEO and social preview problems — then writes your LinkedIn post, X thread and Product Hunt blurb from what's actually on your page.</p></div>
   <form onSubmit={submit} className="rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
    <label htmlFor="url" className="mb-2 block text-sm font-semibold">Your product URL</label><input id="url" type="url" required placeholder="https://yourproduct.com" value={url} onChange={e=>setUrl(e.target.value)} className="w-full rounded-xl border border-slate-600 bg-slate-950 px-4 py-4 text-white placeholder:text-slate-500"/>
    <label htmlFor="tone" className="mb-2 mt-5 block text-sm font-semibold">Writing tone</label><select id="tone" value={tone} onChange={e=>setTone(e.target.value)} className="w-full rounded-xl border border-slate-600 bg-slate-950 px-4 py-3"><option>Professional</option><option>Friendly</option><option>Bold</option></select>
    <button disabled={busy} className="mt-5 w-full rounded-xl bg-cyan-300 px-5 py-4 font-extrabold text-slate-950 hover:bg-cyan-200 disabled:opacity-60">{busy?"Scanning…":"Run preflight →"}</button>
    {busy&&<ol aria-live="polite" className="mt-5 space-y-2 text-sm text-cyan-100">{["Checking accessibility…","Reading your site…","Writing your launch post…"].map((x,i)=><li className={step>=i?"opacity-100":"opacity-40"} key={x}>{step>i?"✓ ":"◌ "}{x}</li>)}</ol>}
    {error&&<p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
    <p className="mt-4 text-xs leading-5 text-slate-400">Public websites only. Your URL is scanned; no account needed.</p>
   </form>
  </section>
  <section className="border-t border-slate-800 py-12"><h2 className="text-2xl font-bold">How it works</h2><div className="mt-6 grid gap-5 md:grid-cols-3">{["Paste your URL","Get your launch readiness score","Fix what matters and launch with ready-made posts"].map((x,i)=><div className="rounded-2xl border border-slate-800 p-5" key={x}><span className="text-sm text-cyan-300">0{i+1}</span><p className="mt-3 font-semibold">{x}</p></div>)}</div></section>
  <section className="border-t border-slate-800 py-12"><h2 className="text-2xl font-bold">Straightforward pricing</h2><div className="mt-6 grid gap-5 md:grid-cols-2"><div className="rounded-2xl border border-slate-700 p-6"><h3 className="text-xl font-bold">Free</h3><p className="mt-2 text-3xl font-black">€0</p><ul className="mt-5 list-disc space-y-2 pl-5 text-slate-300"><li>Launch readiness score</li><li>Top 5 accessibility issues</li><li>Social preview check</li><li>1 LinkedIn post</li></ul></div><div className="rounded-2xl border border-cyan-300 bg-slate-900 p-6"><h3 className="text-xl font-bold">Full kit — €9</h3><p className="mt-2 text-3xl font-black">€9 <span className="text-sm font-normal text-slate-400">one-time</span></p><ul className="mt-5 list-disc space-y-2 pl-5 text-slate-300"><li>Every issue with the code fix</li><li>X thread</li><li>Product Hunt tagline + description</li><li>5 alternative hooks</li><li>Launch image (1200×630)</li></ul></div></div></section>
  <section className="border-t border-slate-800 py-10"><h2 className="text-xl font-bold">A launch is only as strong as its first impression.</h2><p className="mt-3 max-w-3xl leading-7 text-slate-300">Since June 2025, the European Accessibility Act requires many businesses selling online in the EU to make their sites accessible. And a broken link preview kills a launch post.</p></section>
  <footer className="flex flex-col gap-2 border-t border-slate-800 py-8 text-xs text-slate-400 md:flex-row md:justify-between"><span>Test mode — no real money is charged.</span><span>Built with Codex · Payments by Mollie</span></footer>
 </main>
}
