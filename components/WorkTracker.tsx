"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const EXCLUDED_PATHS = ["/", "/login", "/reset-password"];

export function WorkTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname || EXCLUDED_PATHS.includes(pathname)) return;

    const query = searchParams.toString();
    const fullPath = query ? `${pathname}?${query}` : pathname;

    const lastWork = {
      path: fullPath,
      label: formatPathLabel(pathname),
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem("uepl_last_work", JSON.stringify(lastWork));
  }, [pathname, searchParams]);

  return null;
}

function formatPathLabel(path: string) {
  const segment = path.split("/").filter(Boolean).pop() || "Dashboard";
  return segment
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}