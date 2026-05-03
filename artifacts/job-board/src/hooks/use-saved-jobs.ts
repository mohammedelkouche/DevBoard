import { useState, useEffect, useCallback } from "react";

export function useSavedJobs() {
  const [savedJobIds, setSavedJobIds] = useState<number[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem("devboard-saved-jobs");
    if (stored) {
      try {
        setSavedJobIds(JSON.parse(stored));
      } catch (e) {
        // ignore
      }
    }
  }, []);

  const saveJob = useCallback((id: number) => {
    setSavedJobIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem("devboard-saved-jobs", JSON.stringify(next));
      return next;
    });
  }, []);

  const isSaved = useCallback((id: number) => savedJobIds.includes(id), [savedJobIds]);

  return { savedJobIds, saveJob, isSaved };
}
