export { emailTailwind } from "./layout.tsx";
export { fill, type Locale, locales, messages, product, toLocale } from "./messages.ts";
export { type Outgoing, resolveRecipient, type SendResult, sendEmail } from "./send.ts";
export {
  type EmailLanguage,
  type EmailSettings,
  emailDefaults,
  emailLanguages,
  parseFrom,
  senderOf,
  sendingDomain,
} from "./settings.ts";
export { InvitationEmail, type InvitationEmailProps } from "./templates/invitation.tsx";
export { SignInCodeEmail, type SignInCodeEmailProps } from "./templates/sign-in-code.tsx";
export { TestEmail, type TestEmailProps } from "./templates/test.tsx";
