"use client";
/* eslint-disable @next/next/no-img-element */
import { motion } from "framer-motion";
import content from "@/data/pages/home/trusted-by.json";
import styles from "./TrustedBy.module.css";

const logos = content.logos;

export default function TrustedBy() {
  return (
    <section className={styles.section}>
      <div className="container">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className={styles.label}
        >
          {content.label}
        </motion.p>

        <ul className={styles.row}>
          {logos.map((logo, i) => (
            <motion.li
              key={logo.name}
              className={styles.logoItem}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: i * 0.1 }}
            >
              <img src={logo.src} alt={logo.name} title={logo.name} className={styles.logoImg} loading="lazy" />
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
