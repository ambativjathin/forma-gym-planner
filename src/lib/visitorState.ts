export type VisitorState = "new" | "partial" | "returning";

export const STORAGE_PREFIX = "forma_gym_v1";
export const ONBOARDING_DRAFT_KEY = "onboarding_draft";

/**
 * Tiny synchronous script injected in <head> before first paint.
 * Sets document.documentElement.dataset.formaVisitor to "returning", "partial", or "new"
 * so CSS can hide the landing page immediately for returning users with zero flash.
 */
export const VISITOR_BOOTSTRAP_SCRIPT = `(function(){try{var p="forma_gym_v1:",s="new",k,i,v,o;for(i=0;i<localStorage.length;i++){k=localStorage.key(i);if(!k||k.indexOf(p)!==0)continue;if(k.slice(-8)===":profile"){v=localStorage.getItem(k);if(!v)continue;o=JSON.parse(v);if(o&&o.onboardingCompleted===true){s="returning";break;}if(o&&o.onboardingCompleted===false&&s==="new"){s="partial";}}else if(k.slice(-17)===":onboarding_draft"){if(s==="new")s="partial";}else if(k.slice(-9)===":sessions"||k.slice(-10)===":schedules"||k.slice(-16)===":workout_history"||k.slice(-10)===":food_logs"||k.slice(-10)===":lift_logs"){v=localStorage.getItem(k);if(v&&v.length>2){s="returning";break;}}}document.documentElement.dataset.formaVisitor=s;}catch(e){document.documentElement.dataset.formaVisitor="new";}})();`;

export function detectVisitorState(): VisitorState {
  if (typeof window === "undefined") return "new";
  try {
    const p = `${STORAGE_PREFIX}:`;
    let state: VisitorState = "new";
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(p)) continue;
      if (k.endsWith(":profile")) {
        const raw = window.localStorage.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { onboardingCompleted?: boolean };
        if (parsed?.onboardingCompleted === true) return "returning";
        if (parsed?.onboardingCompleted === false && state === "new") {
          state = "partial";
        }
      } else if (k.endsWith(`:${ONBOARDING_DRAFT_KEY}`)) {
        if (state === "new") state = "partial";
      } else if (
        k.endsWith(":sessions") ||
        k.endsWith(":schedules") ||
        k.endsWith(":workout_history") ||
        k.endsWith(":food_logs") ||
        k.endsWith(":lift_logs")
      ) {
        const raw = window.localStorage.getItem(k);
        if (raw && raw.length > 2) return "returning";
      }
    }
    return state;
  } catch {
    return "new";
  }
}
