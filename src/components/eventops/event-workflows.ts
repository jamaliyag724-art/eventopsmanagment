export const workflows = [
  {
    slug: "conference",
    en: ["Confirm the speakers", "Assign a stage manager", "Test the AV setup"],
    hi: ["वक्ताओं की पुष्टि करें", "मंच प्रभारी चुनें", "ऑडियो और वीडियो जाँचें"],
  },
  {
    slug: "wedding",
    en: ["Confirm the guest count", "Book the caterer", "Approve the mandap layout"],
    hi: ["अतिथियों की संख्या तय करें", "कैटरर बुक करें", "मंडप का नक्शा मंज़ूर करें"],
  },
  {
    slug: "festival",
    en: ["Reserve the grounds", "Assign volunteer shifts", "Schedule the sound check"],
    hi: ["मैदान बुक करें", "स्वयंसेवकों की शिफ़्ट तय करें", "साउंड चेक का समय तय करें"],
  },
  {
    slug: "exhibition",
    en: ["Allocate exhibitor booths", "Check power requirements", "Share the setup schedule"],
    hi: ["स्टॉल बाँटें", "बिजली की ज़रूरत जाँचें", "तैयारी का समय साझा करें"],
  },
  {
    slug: "venue",
    en: ["Check date availability", "Reserve equipment", "Confirm the handover time"],
    hi: ["तारीख़ की उपलब्धता जाँचें", "उपकरण बुक करें", "हैंडओवर का समय तय करें"],
  },
] as const;
export type EventSlug = (typeof workflows)[number]["slug"];
export function parseEvent(value: unknown): EventSlug | undefined {
  return workflows.find((w) => w.slug === value)?.slug;
}
