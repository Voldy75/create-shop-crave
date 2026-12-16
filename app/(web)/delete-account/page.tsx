import type { Metadata } from "next";
import { ContactEmail, LegalPage, type LegalSection } from "@/components/web/LegalPage";

export const metadata: Metadata = {
  title: "Delete your account — meshi (Crave & Create)",
  description: "How to delete your meshi account and data, with or without the app.",
};

/** Google Play's Data safety form links here. It must stay public. */
const SECTIONS: LegalSection[] = [
  { title: "In the app", body: "Open Profile → Account → Delete account, and confirm." },
  { title: "On the web", body: "You don’t need the app installed. Sign in here, open Settings → Account → Delete account, and confirm." },
  { title: "If you can’t sign in", body: <>Write to <ContactEmail /> from the email address on the account and ask us to delete it.</> },
  {
    title: "What is deleted",
    body: "Deletion starts as soon as you confirm, and can’t be undone:",
    items: [
      "Your profile, meal logs, goals and usage counts.",
      "Bo’s saved food profile, everything you asked Bo to do, and your consent history.",
      "Notification settings, your WhatsApp number, and your Swiggy connection.",
      "AI answers you reported.",
      "Your meshi+ plan. A monthly subscription is cancelled first, so you are not charged again.",
      "Saved recipes, plans and chats on the device you delete from.",
    ],
  },
  {
    title: "What is kept",
    items: [
      "Swiggy keeps your Swiggy account and orders. Razorpay or Stripe keep payment records the law requires.",
      "Other phones or browsers you used keep their own copy of saved recipes and chats until you sign out there.",
      "If our team ever changed your plan or access, the record of that change stays, under an account ID that no longer leads to you.",
      "Our database provider’s backups can hold a copy for a short time before they are replaced.",
    ],
  },
  { title: "Only want to remove some data?", body: "You can turn off Bo’s memory, notifications or Swiggy in Settings without deleting your account. Turning off Bo’s memory deletes that data straight away." },
];

export default function DeleteAccountInfoPage() {
  return (
    <LegalPage
      title="Delete your account"
      updated="13 December 2026"
      intro="How to delete your meshi (Crave & Create) account and its data, with or without the app."
      sections={SECTIONS}
    />
  );
}
