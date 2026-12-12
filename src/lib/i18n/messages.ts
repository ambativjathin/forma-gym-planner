export type SupportedLocale = "en";

const EN_MESSAGES = {
  "nav.profile": "Profile",
  "nav.workouts": "Workouts",
  "nav.planner": "Planner",
  "nav.diet": "Diet",
  "nav.exercises": "Exercise Library",
  "nav.coach": "Coach Chat",
  "share.title": "Shared Forma Plan",
  "share.print": "Print / Save as PDF",
  "share.empty": "No shared plan payload found in this link.",
  "achievements.title": "Milestones & Consistency",
  "achievements.toggle": "Show achievements & streaks",
} as const;

export type MessageKey = keyof typeof EN_MESSAGES;

const DICTS: Record<SupportedLocale, Record<MessageKey, string>> = {
  en: EN_MESSAGES,
};

export function t(key: MessageKey, locale: SupportedLocale = "en"): string {
  return DICTS[locale]?.[key] ?? EN_MESSAGES[key];
}
