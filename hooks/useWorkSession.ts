"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface UseWorkSessionOptions<T> {
  pageLabel: string;
  draftKey: string;
  defaultTab?: string;
  initialForm: T;
}

export function useWorkSession<T extends Record<string, any>>({
  pageLabel,
  draftKey,
  defaultTab = "",
  initialForm,
}: UseWorkSessionOptions<T>) {
  const pathname = usePathname();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [formData, setFormData] = useState<T>(initialForm);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const storageKey = `uepl_draft_${draftKey}`;

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      try {
        const localRaw = localStorage.getItem(storageKey);
        if (localRaw && mounted) {
          const parsed = JSON.parse(localRaw);
          if (parsed.activeTab) setActiveTab(parsed.activeTab);
          if (parsed.draftData && Object.keys(parsed.draftData).length > 0) {
            setFormData({ ...initialForm, ...parsed.draftData });
            setHasRestoredDraft(true);
          }
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (user && mounted) {
          const { data } = await supabase
            .from("user_work_sessions")
            .select("active_tab, draft_key, draft_data")
            .eq("user_id", user.id)
            .single();

          if (data && data.draft_key === draftKey) {
            if (data.active_tab) setActiveTab(data.active_tab);
            if (data.draft_data && Object.keys(data.draft_data).length > 0) {
              setFormData({ ...initialForm, ...data.draft_data });
              setHasRestoredDraft(true);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load work session:", err);
      } finally {
        if (mounted) setIsLoaded(true);
      }
    }

    loadSession();
    return () => {
      mounted = false;
    };
  }, [draftKey]);

  useEffect(() => {
    if (!isLoaded) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(async () => {
      const payload = {
        last_path: pathname,
        page_label: pageLabel,
        active_tab: activeTab,
        draft_key: draftKey,
        draft_data: formData,
        updated_at: new Date().toISOString(),
      };

      localStorage.setItem(storageKey, JSON.stringify({
        activeTab,
        draftData: formData,
      }));
      localStorage.setItem("uepl_last_work", JSON.stringify(payload));

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from("user_work_sessions").upsert({
            user_id: user.id,
            ...payload,
          });
        }
      } catch (err) {
        console.error("Auto-save failed:", err);
      }
    }, 800);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [activeTab, formData, isLoaded, pathname, pageLabel, draftKey]);

  const clearDraft = useCallback(async () => {
    setFormData(initialForm);
    setHasRestoredDraft(false);
    localStorage.removeItem(storageKey);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("user_work_sessions")
          .update({ draft_data: {}, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .eq("draft_key", draftKey);
      }
    } catch (err) {
      console.error("Clear draft failed:", err);
    }
  }, [draftKey, initialForm, storageKey]);

  return {
    activeTab,
    setActiveTab,
    formData,
    setFormData,
    hasRestoredDraft,
    clearDraft,
  };
}
