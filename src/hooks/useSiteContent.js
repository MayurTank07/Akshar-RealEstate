import { useSyncExternalStore } from "react";
import { createSiteContentStore } from "../utils/siteContentStore";
import { publicApi } from "../services/api";
import { defaultAboutContent, defaultContactContent, defaultHomeSectionsContent, defaultNavbarAreas, defaultTopLists } from "../config/navigationContent";

const defaults = {
  siteName: "Akshar Estate The Property HUB",
  heroTitle: "Agricultural Land, Plots & Properties for Sale in Gujarat",
  heroSubtitle: "Explore agricultural land, residential plots and sale listings in Gandhinagar, Ahmedabad and nearby Gujarat locations.",
  navbarAreas: defaultNavbarAreas,
  navbarTopLists: defaultTopLists,
  aboutContent: defaultAboutContent,
  contactContent: defaultContactContent,
  homeSectionsContent: defaultHomeSectionsContent,
  heroImage: "/house.jpg",
  heroCtaText: "Search",
};


export function migrateLegacySiteContent(content) {
  const contact = content.contactContent || {};
  const about = content.aboutContent || {};
  const legacyAddress = "4/1, 4Th Floor, B.K.Complex, Above Kotak Mahindra Bank, Opp, Canara Bank, Gh Road, Sector 16, Gandhinagar : 382016 Gujarat India";
  const migratedContact = {
    ...contact,
    address: contact.address === legacyAddress ? defaultContactContent.address : contact.address,
    subtitle: contact.subtitle === "Share your requirement and our team will help with verified options across Gujarat." ? defaultContactContent.subtitle : contact.subtitle,
    footerDescription: contact.footerDescription === "Your trusted Gujarat partner for verified Residential, commercial and Industrial spaces, Agriculture Land, Residential Plots, Investment, ROI, Pre Launch, Barter Property and real estate guidance." ? defaultContactContent.footerDescription : contact.footerDescription,
    officeTiming: contact.officeTiming === "Mon - Sat, 10:00 AM to 7:00 PM" ? defaultContactContent.officeTiming : contact.officeTiming,
    ...(contact.location ? { location: {
      ...contact.location,
      address: contact.location.address === legacyAddress ? defaultContactContent.location.address : contact.location.address,
    } } : {}),
  };
  return {
    ...content,
    aboutContent: {
      ...defaultAboutContent,
      ...about,
      subtitle: about.subtitle === "Akshar Estate The Property HUB is a Gujarat-focused brokerage committed to helping clients find the right property with transparency and ease." ? defaultAboutContent.subtitle : about.subtitle ?? defaultAboutContent.subtitle,
      mainDescription: about.mainDescription === "We simplify real estate and build lasting relationships through performance. We connect people to the best residential and commercial opportunities." ? defaultAboutContent.mainDescription : about.mainDescription ?? defaultAboutContent.mainDescription,
    },
    contactContent: { ...defaultContactContent, ...migratedContact },
    heroTitle: content.heroTitle === "We Turn Spaces into Places You Call Home" ? defaults.heroTitle : content.heroTitle,
    heroSubtitle: /^Discover verified homes, apartments, and investment-ready properties across /i.test(content.heroSubtitle || "") || content.heroSubtitle === "Explore verified agricultural land, residential plots and sale properties in Gandhinagar, Ahmedabad and nearby Gujarat locations." ? defaults.heroSubtitle : content.heroSubtitle,
  };
}

const contentStore = createSiteContentStore({
  defaults,
  browser: typeof window === "undefined" ? undefined : window,
  page: typeof document === "undefined" ? undefined : document,
  load: async () => {
    const response = await publicApi.content({ cache: "no-store" });
    return migrateLegacySiteContent(response.data.reduce((acc, item) => ({ ...acc, [item.key]: item.value }), defaults));
  },
});

export const notifySiteContentSaved = () => contentStore.notifySaved();

export default function useSiteContent() {
  return useSyncExternalStore(contentStore.subscribe, contentStore.getSnapshot, contentStore.getServerSnapshot);
}
