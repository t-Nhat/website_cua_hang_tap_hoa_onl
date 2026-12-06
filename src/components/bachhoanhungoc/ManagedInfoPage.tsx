"use client";

import type { ReactNode } from "react";
import { useStore } from "@/context/StoreContext";
import type { InfoPageKey } from "@/lib/store/contracts";

export function ManagedInfoPage({ page, children, className }: { page: InfoPageKey; children: ReactNode; className: string }) {
  const { content } = useStore();
  const managed = content?.pages[page];
  return <main className={className}>
    {managed ? <article className="mx-auto max-w-[850px] rounded-2xl border border-gray-100 bg-white p-5 shadow-xs sm:p-8">
      <h1 className="mb-6 border-b border-gray-100 pb-4 text-2xl font-extrabold text-[#1b7dae]">{managed.title}</h1>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700 sm:text-base">{managed.body}</p>
    </article> : children}
  </main>;
}
