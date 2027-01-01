"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface LastWork {
  path: string;
  label: string;
  savedAt: string;
}

export function ResumeWorkButton() {
  const router = useRouter();
  const [lastWork, setLastWork] = useState<LastWork | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("uepl_last_work");
      if (raw) {
        setLastWork(JSON.parse(raw));
      }
    } catch {
      setLastWork(null);
    }
  }, []);

  if (!lastWork) return null;

  return (
    <button
      onClick={() => router.push(lastWork.path)}
      className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-700 transition"
    >
      <span>Resume: {lastWork.label}</span>
    </button>
  );
}