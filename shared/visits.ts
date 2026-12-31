// How far a visitor got, in order. Each step includes the ones before it.
export const VISIT_STEPS = ['visited', 'form_seen', 'form_started', 'sent'] as const;
export type VisitStep = (typeof VISIT_STEPS)[number];

// An open page reports this often, so the owner can see who is there now.
export const REPORT_SECONDS = 30;
