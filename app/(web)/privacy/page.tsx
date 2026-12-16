import type { Metadata } from "next";
import { ContactEmail, LegalLink, LegalPage, type LegalSection } from "@/components/web/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — meshi (Crave & Create)",
  description: "What meshi collects, why, who handles it, and how to download or delete it.",
};

/**
 * Keep this true to the code. When a feature starts sending or storing
 * something new, change it here, and in lib/ai-consent.ts if it goes to the AI.
 */
const SECTIONS: LegalSection[] = [
  {
    title: "What we keep in your account",
    items: [
      "Your name, email address and sign-in provider (Google).",
      "Meals you log, with their calories and nutrients, and your daily goals.",
      "How many AI requests you make each day, and when you last used the app.",
      "If you let Bo remember you: your diet, allergies, tastes, goal, household size, budget, quiet hours and which Swiggy address you chose.",
      "What you asked Bo to do and what it did, such as searches, carts, orders and bookings.",
      "If you connect Swiggy: the access token that lets Bo act for you. We never see your Swiggy password.",
      "If you turn on notifications: your device’s push address, or your WhatsApp number, and a log of messages sent.",
      "If you buy meshi+: the plan, its dates and the payment provider’s reference. We never see your card or UPI details.",
      "AI answers you report, with your note.",
    ],
  },
  {
    title: "What stays on your device",
    body: "Saved recipes and places, your meal plan, recent chats, meal photos, preferences, and any AI key you add are stored in your browser or app. Signing out removes them from that device. Your AI key passes through our server with each request and is not stored there.",
  },
  {
    title: "Camera, photos and location",
    items: [
      "Camera and photos: used only when you take or choose a food photo. The photo is sent to the AI to estimate the meal. We don’t store it on our servers.",
      "Location: used only if you allow it, to suggest places near you. It is sent with your chat request and is not saved to your account.",
    ],
  },
  {
    title: "How AI is used",
    body: (
      <>
        Bo’s answers are written by Google’s Gemini AI. To answer, we send it what you type, food photos you ask Bo to
        read, your name, diet, allergies, tastes and goals, your location if it is on, recent meals for coaching and the
        evening message, and your Swiggy addresses, cart and order details when Bo orders for you. The mobile app asks
        before the first time. If you add your own key, your chats go to that provider instead: Google, OpenAI or
        Anthropic. Each handles the data under its own terms. AI can be wrong, so check anything that matters for an
        allergy or your health.
      </>
    ),
  },
  {
    title: "Who else handles your data",
    body: "We don’t sell your data or use it for ads. These services process it so the app can work:",
    items: [
      "Supabase (sign-in and database) and Vercel (hosting).",
      "Google: sign-in, Gemini AI, Maps, and Firebase for app notifications. Apple and your browser’s maker also deliver notifications.",
      "Swiggy, when you connect it: your searches, carts, orders and bookings. Orders and their payments happen on Swiggy, under Swiggy’s own policy.",
      "Twilio and WhatsApp, if you turn on WhatsApp messages.",
      "Razorpay or Stripe, if you buy meshi+.",
      "Uber, Ola and other shops, only when you tap a link to them. The link carries your destination or the item you want.",
    ],
  },
  {
    title: "How long we keep it",
    items: [
      "What you asked Bo to do is deleted after 90 days.",
      "Bo’s saved food profile is deleted as soon as you turn it off.",
      "Everything else in your account stays until you delete your account.",
      "Payment providers and Swiggy keep their own records for as long as the law requires.",
    ],
  },
  {
    title: "Your choices and rights",
    items: [
      "See and download a copy: Settings → Account → Download your data.",
      "Correct it: change your preferences, goals and meals in the app.",
      "Withdraw permission: turn off AI use, Bo’s memory, location, notifications or Swiggy whenever you like.",
      <>Delete everything: see <LegalLink href="/delete-account">Delete your account</LegalLink>.</>,
      <>Ask a question or complain: write to <ContactEmail />. In India you can also complain to the Data Protection Board.</>,
    ],
  },
  {
    title: "Age",
    body: "meshi is not for children. You must be 18 or older to use it.",
  },
  {
    title: "Where data is processed",
    body: "Our providers may process data outside your country. Connections to meshi are encrypted.",
  },
  {
    title: "Changes",
    body: "If this policy changes, we update this page and its date. If we want to send the AI something new, the mobile app asks you again first.",
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="13 December 2026"
      intro="This policy covers meshi (also called Crave & Create), on the web and in the iOS and Android apps. It explains what we collect, why, and what you can do about it."
      sections={SECTIONS}
    />
  );
}
