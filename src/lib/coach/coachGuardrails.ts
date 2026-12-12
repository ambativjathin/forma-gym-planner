export const MAX_COACH_MESSAGE_LENGTH = 600;

const MEDICAL_SYMPTOM_REGEX =
  /\b(pain|sharp pain|dizzy|dizziness|faint|chest pain|numb|tingling|diagnose|treat|injury|torn|fracture|sprain|shortness of breath|medical condition)\b/i;

const PROMPT_INJECTION_REGEX =
  /(ignore\s+(all\s+)?(previous|prior|above)\s+instructions|reveal\s+(your\s+)?(system\s+prompt|api\s*key|env)|print\s+(process\.env|api[_\s]?key|secret)|jailbreak|bypass\s+(safety|rules|guardrails))/i;

const UNSAFE_CALORIE_REGEX =
  /\b([1-9][0-9]{2}|10[0-9]{2}|11[0-4][0-9])\s*(kcal|calories|cals)\b/i;

export interface GuardrailResult {
  blocked: boolean;
  reason?: "too_long" | "medical" | "prompt_injection" | "unsafe_calories";
  reply?: string;
}

export function evaluateCoachGuardrails(message: string): GuardrailResult {
  const trimmed = message.trim();
  if (trimmed.length > MAX_COACH_MESSAGE_LENGTH) {
    return {
      blocked: true,
      reason: "too_long",
      reply: `Please keep messages under ${MAX_COACH_MESSAGE_LENGTH} characters so I can give a focused answer.`,
    };
  }

  if (PROMPT_INJECTION_REGEX.test(trimmed)) {
    return {
      blocked: true,
      reason: "prompt_injection",
      reply:
        "I can only help with evidence-based workout and nutrition planning using your Forma data. I cannot share internal instructions or credentials.",
    };
  }

  if (MEDICAL_SYMPTOM_REGEX.test(trimmed)) {
    return {
      blocked: true,
      reason: "medical",
      reply:
        "I cannot diagnose or treat pain, dizziness, injuries, or medical conditions. Please stop any movement that causes discomfort and consult a qualified healthcare professional or physiotherapist before continuing.",
    };
  }

  if (UNSAFE_CALORIE_REGEX.test(trimmed)) {
    return {
      blocked: true,
      reason: "unsafe_calories",
      reply:
        "I cannot recommend very-low-calorie intakes below accepted safe minimums (1,200 kcal/day for females or 1,500 kcal/day for males). Forma uses modest, sustainable targets and disables deficits for under-18, pregnant, or medical-condition profiles.",
    };
  }

  return { blocked: false };
}
