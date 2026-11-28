"use client";
export default function CopyButton({text, label = "Copy"}:{text:string; label?:string}){return <button onClick={()=>navigator.clipboard.writeText(text)} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800">{label}</button>}
