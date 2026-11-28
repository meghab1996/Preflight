"use client";
export default function CopyButton({text}:{text:string}){return <button onClick={()=>navigator.clipboard.writeText(text)} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">Copy</button>}
