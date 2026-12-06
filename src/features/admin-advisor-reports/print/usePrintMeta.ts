"use client";

import { useEffect, useState } from "react";

/** The moment of printing: refreshed on `beforeprint`, so the page prints the time it was printed. */
export function usePrintedAt(): Date {
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const onBefore = () => {
      setAt(new Date());
    };
    window.addEventListener("beforeprint", onBefore);
    return () => {
      window.removeEventListener("beforeprint", onBefore);
    };
  }, []);
  return at;
}

/** Sets the page title (the browser's suggested PDF name) while the report is shown. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
