/**
 * Board P22: how people get into the platform and for how long. The console saves these values (the services'
 * platform settings, section "security"); the auth instance that answers sign-in requests is built with them.
 * A platform not configured yet runs on the defaults, which are how sign-in worked before the page existed.
 */

/** Who may get a new account: anyone, only someone invited, or anyone with an email on the listed domains. */
export const signUpModes = ["anyone", "invite", "domains"] as const;
export type SignUpMode = (typeof signUpModes)[number];

/** The choices the page offers, so a saved value is always one the auth instance knows how to use. */
export const sessionDayChoices = [1, 7, 30] as const;
export const codeAttemptChoices = [3, 5, 10] as const;
export const codeMinuteChoices = [5, 10, 15] as const;
export const inviteDayChoices = [2, 7, 14] as const;
export const supportMinuteChoices = [15, 30, 60] as const;

export interface SecuritySettings {
  signUp: SignUpMode;
  /** For signUp "domains": the email domains that may get an account, lower case, without "@". */
  domains: string[];
  sessionDays: (typeof sessionDayChoices)[number];
  codeAttempts: (typeof codeAttemptChoices)[number];
  codeMinutes: (typeof codeMinuteChoices)[number];
  inviteDays: (typeof inviteDayChoices)[number];
  /** An operator who has a passkey signs in with it, never with the email code. */
  operatorPasskey: boolean;
  /** The longest support access (board P19) an operator can open. */
  supportMinutes: (typeof supportMinuteChoices)[number];
}

export const securityDefaults: SecuritySettings = {
  signUp: "anyone",
  domains: [],
  sessionDays: 7,
  codeAttempts: 5,
  codeMinutes: 10,
  inviteDays: 7,
  operatorPasskey: false,
  supportMinutes: 60,
};

/** Whether an email may get a new account under these settings, before invitations are counted. */
export function openSignUp(settings: SecuritySettings, email: string): boolean {
  if (settings.signUp === "anyone") return true;
  if (settings.signUp === "invite") return false;
  const domain = email.split("@").pop()?.toLowerCase() ?? "";
  return settings.domains.includes(domain);
}
