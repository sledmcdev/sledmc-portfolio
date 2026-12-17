"use client";

import { motion } from "framer-motion";
import SectionHeader from "@/components/shared/SectionHeader";
import { AWARDS } from "@/lib/data";
import content from "@/data/pages/home/awards.json";
import styles from "./AwardsSection.module.css";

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

        <div className={styles.grid}>
          {AWARDS.map((award, i) => {
            const imagePath = content.images[i % content.images.length];

            return (
              <motion.div
                key={award.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12 }}
                className={styles.item}
              >
                <div className={styles.emblemWrapper}>
                  <img
                    src={imagePath}
                    alt={award.title}
                    className={styles.emblemImg}
                  />
                </div>

                <h3 className={styles.title}>{award.title}</h3>

                {award.issuer && (
                  <p className={styles.issuer}>{award.issuer}</p>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}