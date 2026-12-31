import { useEffect } from 'react';
import type { Language } from '../../shared/language.ts';
import { REPORT_SECONDS, VISIT_STEPS, type VisitStep } from '../../shared/visits.ts';

const STORAGE_KEY = 'visit';
let visitId: string | undefined;
let furthest: VisitStep = 'visited';

// Kept for this tab only, so reloading the page is not a new visit.
function getVisitId() {
  if (visitId) return visitId;
  try {
    visitId = sessionStorage.getItem(STORAGE_KEY) ?? crypto.randomUUID();
    sessionStorage.setItem(STORAGE_KEY, visitId);
  } catch {
    // Browsers can block storage. The visit then lasts until the page is closed.
    visitId ??= crypto.randomUUID?.();
  }
  return visitId;
}

// The website that linked here, without the page or anything searched for.
function getSource() {
  if (!document.referrer) return null;
  const { hostname } = new URL(document.referrer);
  return hostname === location.hostname ? null : hostname.replace(/^www\./, '');
}

// Counting visits must never get in the customer's way, so failures are ignored.
export async function reportStep(step: VisitStep, language: Language) {
  if (VISIT_STEPS.indexOf(step) > VISIT_STEPS.indexOf(furthest)) furthest = step;
  try {
    await fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: getVisitId(), language, step: furthest, source: getSource() }),
      keepalive: true, // still arrives when the page is closing
    });
  } catch {
    // Nothing to do.
  }
}

export function useVisitReports(language: Language) {
  useEffect(() => {
    const report = () => void reportStep('visited', language);
    const reportIfVisible = () => {
      if (document.visibilityState === 'visible') report();
    };
    reportIfVisible();
    const timer = setInterval(reportIfVisible, REPORT_SECONDS * 1000);
    // On leaving as well, which gives the length of the visit.
    document.addEventListener('visibilitychange', report);

    const form = document.getElementById('request');
    const start = () => void reportStep('form_started', language);
    form?.addEventListener('input', start, { once: true });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void reportStep('form_seen', language);
      },
      { rootMargin: '0px 0px -30% 0px' }, // well into the screen, not just its edge
    );
    if (form) observer.observe(form);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', report);
      form?.removeEventListener('input', start);
      observer.disconnect();
    };
  }, [language]);
}
