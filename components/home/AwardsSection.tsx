"use client";
import { motion } from "framer-motion";
import { Award, ShieldCheck, Trophy, Star } from "lucide-react";
import SectionHeader from "@/components/shared/SectionHeader";
import { AWARDS } from "@/lib/data";
import content from "@/data/pages/home/awards.json";
import styles from "./AwardsSection.module.css";

const ICON_MAP: Record<string, React.ElementType> = {
  Trophy,
  Award,
  Star,
  ShieldCheck,
};

export default function AwardsSection() {
  return (
    <section className={`section ${styles.section}`}>
      <div className="container">
        <SectionHeader
          label={content.label}
          title={content.title}
          subtitle={content.subtitle}
          center
        />
        <div className={styles.band}>
          {AWARDS.map((award, i) => {
            const Icon =
              ICON_MAP[content.icons[i % content.icons.length]] || Award;
            return (
              <motion.div
                key={award.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={styles.award}
              >
                {/* Emblem Container */}
                <div className={styles.emblemWrapper}>
                  {/* Layer 1: Inner Gold Rings */}
                  <div className={styles.outerCircle}>
                    <div className={styles.innerCircle} />
                  </div>

                  {/* Layer 2: Gold Laurel Wreath */}
                  <img
                    src="/images/award/gold-wreath-3d.png"
                    alt=""
                    aria-hidden="true"
                    className={styles.wreathImg}
                  />

                  {/* Layer 3: Icon & Year */}
                  <div className={styles.centerContent}>
                    <Icon size={36} strokeWidth={2.1} className={styles.icon} />
                    <span className={styles.year}>{award.year}</span>
                  </div>
                </div>

                <h3 className={styles.title}>{award.title}</h3>
                <p className={styles.issuer}>{award.issuer}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}