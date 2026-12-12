/* eslint-disable @next/next/no-img-element */
import nav from "@/data/site/navigation.json";
import styles from "./BrandEmblem.module.css";

/* Kept in code, not in navigation.json, so the hourly Notion CMS sync cannot drop it. */
const DARK_SRC = "/logo-dark.png";

interface BrandEmblemProps {
  /** Applied to both images (size them like a normal <img>). */
  className?: string;
}

/** SLEDMC emblem. Ships the navy/gold version for the light theme and a light/gold version for
 *  the dark theme; CSS picks one from the <html data-theme> attribute, so there is no flash on load. */
export default function BrandEmblem({ className = "" }: BrandEmblemProps) {
  return (
    <>
      <img src={nav.logo.src} alt={nav.logo.alt} className={`${styles.onLight} ${className}`} draggable={false} />
      <img src={DARK_SRC} alt={nav.logo.alt} className={`${styles.onDark} ${className}`} draggable={false} />
    </>
  );
}
