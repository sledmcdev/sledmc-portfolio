"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import LionMotif from "@/components/shared/LionMotif";
import heroJson from "@/data/pages/home/hero.json";
import styles from "./HeroSection.module.css";

type HeadlinePart = { text: string; highlight?: boolean };
const content = heroJson;
const headlineParts: HeadlinePart[] = content.headline;

export default function HeroSection() {
  return (
    <section id="hero" className={styles.hero} aria-label={content.ariaLabel}>
      {/* Background image */}
      <div className={styles.bgImage} aria-hidden="true">
        <Image
          src={content.image}
          alt=""
          fill
          priority
          sizes="100vw"
          className={styles.bgDesktop}
          style={{ objectFit: "cover" }}
        />
        {/* Phones: a tall version of the same photo (whole scene at the bottom, extended sky above) */}
        <Image
          src={content.imageMobile}
          alt=""
          width={1080}
          height={2340}
          loading="eager"
          sizes="100vw"
          className={styles.bgMobile}
        />
      </div>
      <div className={styles.bgOverlay} aria-hidden="true" />

      <LionMotif width={480} opacity={0.06} className={styles.lion} />
      <div className={`container ${styles.inner}`}>
        {/* Text Content + Buttons on the Left */}
        <div className={styles.content}>
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="mono-eyebrow"
          >
            {content.eyebrow}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            className={styles.headline}
          >
            {headlineParts.map((part, i) =>
              part.highlight ? (
                <span key={i} className={styles.highlight}>{part.text}</span>
              ) : (
                <span key={i}>{part.text}</span>
              )
            )}
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className={styles.copy}
          >
            <p className={styles.tagline}>{content.tagline}</p>
            <p className={styles.subheadline}>{content.description}</p>
          </motion.div>

          {/* Dual CTA: Candidates / Partners on the Left */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className={styles.ctas}
          >
            {content.ctas.map((cta) => (
              <Link
                key={cta.href}
                href={cta.href}
                className={`${styles.mainCtaBtn} ${cta.variant === "navy" ? styles.ctaNavy : ""}`}
              >
                <span>{cta.label}</span>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.55 }}
            className={styles.footnote}
          >
            {content.footnote}
          </motion.p>
        </div>
      </div>
    </section>
  );
}