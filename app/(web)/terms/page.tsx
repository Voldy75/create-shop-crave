import type { Metadata } from "next";
import { ContactEmail, LegalLink, LegalPage, type LegalSection } from "@/components/web/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use — meshi (Crave & Create)",
  description: "The rules for using meshi on the web and in the iOS and Android apps.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "Who can use meshi",
    body: "You must be 18 or older. Keep your account to yourself, and tell us if you think someone else is using it.",
  },
  {
    title: "AI answers can be wrong",
    body: "Recipes, nutrition numbers, prices and restaurant details come from AI and are estimates. They are not medical or dietary advice. Always check ingredients yourself if you have an allergy or a health condition, and talk to a professional about medical decisions.",
  },
  {
    title: "Orders, bookings and rides",
    items: [
      "Bo can prepare orders and bookings with your Swiggy account. Nothing is placed until you approve it on the card that shows the details.",
      "Your contract for the food, groceries, table or ride is with Swiggy, the restaurant, the store or the ride company, not with us.",
      "Delivery, refunds and cancellations follow that company’s rules. Ask them first if something goes wrong.",
    ],
  },
  {
    title: "Paid plans",
    body: "If you buy meshi+, the price and length are shown before you pay. A monthly subscription renews until you cancel it. A pass is paid once and does not renew. Deleting your account ends your plan straight away. Rights you have by law are not affected.",
  },
  {
    title: "Please don’t",
    items: [
      "Use meshi to break the law, or to create hateful, sexual or harmful content.",
      "Try to break in, overload the service, get around its limits, or copy it automatically.",
      "Place fake orders or bookings.",
    ],
  },
  {
    title: "Reporting an AI answer",
    body: "In the mobile app, tap Report under an answer that is offensive, unsafe or wrong, and we will look at it.",
  },
  {
    title: "Ending your account",
    body: (
      <>
        You can leave at any time: see <LegalLink href="/delete-account">Delete your account</LegalLink>. We may limit or
        close an account that breaks these terms.
      </>
    ),
  },
  {
    title: "Our responsibility",
    body: "We work to keep meshi running and accurate, but it is provided as it is, and we can’t promise it will always be available or free of mistakes. As far as the law allows, we are not responsible for losses caused by AI answers or by other companies’ services. Nothing here limits responsibility that the law does not allow us to limit.",
  },
  {
    title: "Law and changes",
    body: "These terms follow the laws of India. If we change them, we update this page and its date. Using meshi after that means you accept the new terms.",
  },
  {
    title: "Contact",
    body: <>Write to <ContactEmail />.</>,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      updated="13 December 2026"
      intro={<>These terms cover meshi (also called Crave &amp; Create), on the web and in the iOS and Android apps. By using it you agree to them and to our <LegalLink href="/privacy">Privacy Policy</LegalLink>.</>}
      sections={SECTIONS}
    />
  );
}
