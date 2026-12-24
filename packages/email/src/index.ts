export { emailTailwind } from "./layout.tsx";
export { fill, type Locale, locales, messages, product, toLocale, toward } from "./messages.ts";
export {
  emailEvent,
  type Outgoing,
  onEmailSent,
  resolveRecipient,
  type SendResult,
  type SentEmail,
  sendEmail,
} from "./send.ts";
export { parseFrom, senderOf, sendingDomain } from "./settings.ts";
export { InvitationEmail, type InvitationEmailProps } from "./templates/invitation.tsx";
export { NoticeEmail, type NoticeEmailProps, type NoticeName } from "./templates/notice.tsx";
export { PublicSiteEmail, type PublicSiteEmailProps } from "./templates/public-site.tsx";
export { QuoteEmail, type QuoteEmailProps, quoteOpening } from "./templates/quote.tsx";
export { RecoverAccessEmail, type RecoverAccessEmailProps } from "./templates/recover-access.tsx";
export { SignInCodeEmail, type SignInCodeEmailProps } from "./templates/sign-in-code.tsx";
export { SiteRequestEmail, type SiteRequestEmailProps } from "./templates/site-request.tsx";
export {
  SiteRequestReceivedEmail,
  type SiteRequestReceivedEmailProps,
} from "./templates/site-request-received.tsx";
export { TestEmail, type TestEmailProps } from "./templates/test.tsx";
