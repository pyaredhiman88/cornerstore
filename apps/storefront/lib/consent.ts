// The visitor's cookie choice, kept in one small cookie of our own. That cookie is necessary: without it we couldn't
// remember a "no", and we'd have to ask on every page.
export const CONSENT_VERSION = "2026-12-18"; // the date of the banner's wording: a new wording asks again
export const CONSENT_COOKIE = "consent";

export interface Choice {
  consentId: string;
  marketing: boolean;
  version: string;
}

export function readChoice(): Choice | null {
  const raw = document.cookie
    .split("; ")
    .find(c => c.startsWith(CONSENT_COOKIE + "="))
    ?.slice(CONSENT_COOKIE.length + 1);
  if (!raw) return null;
  try {
    const choice = JSON.parse(decodeURIComponent(raw)) as Choice;
    return choice.version === CONSENT_VERSION ? choice : null;
  } catch {
    return null;
  }
}

// The one question the rest of the code asks
export function hasMarketingConsent() {
  return readChoice()?.marketing === true;
}

export function saveChoice(marketing: boolean, api: string) {
  const choice: Choice = {
    consentId: readChoice()?.consentId ?? crypto.randomUUID(),
    marketing,
    version: CONSENT_VERSION
  };
  const value = encodeURIComponent(JSON.stringify(choice));
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax`;
  // and a record on our server: which choice, when, which wording
  fetch(`${api}/consents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(choice),
    keepalive: true
  });
  window.dispatchEvent(new Event("consent-changed"));
}
