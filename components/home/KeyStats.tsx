"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { STATS } from "@/lib/data";
import content from "@/data/pages/home/key-stats.json";
import styles from "./KeyStats.module.css";

function useCountUp(end: number, duration: number = 1400, start: boolean = false) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!start) return;
    let startTime: number | null = null;
    let frameId: number;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Smooth deceleration so the final numbers are easy to read
      const eased = 1 - Math.pow(1 - progress, 2.4);
      const nextCount = Math.min(end, Math.floor(eased * end));

      setCount(nextCount);

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setCount(end);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [start, end, duration]);

  return count;
}

function StatItem({
  stat,
  index,
  inView,
}: {
  stat: (typeof STATS)[0];
  index: number;
  inView: boolean;
}) {
  const match = stat.value.trim().match(/^(\d+)(.*)$/);
  const numericPart = match ? parseInt(match[1], 10) : null;
  const hasNumber = numericPart !== null && !Number.isNaN(numericPart);
  const inlineSuffix = match ? match[2] : "";
  const extraSuffix = stat.suffix ?? "";
  const combinedSuffix = `${inlineSuffix}${extraSuffix}`;

  const duration = hasNumber && numericPart <= 10 ? 900 : 1600;
  const count = useCountUp(hasNumber ? numericPart : 0, duration, inView && hasNumber);

  const formattedValue = hasNumber
    ? `${inView ? count : 0}${combinedSuffix}`
    : `${stat.value}${extraSuffix}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.45, delay: index * 0.12 }}
      className={styles.statCard}
    >
      <div className={styles.statValue}>{formattedValue}</div>
      <div className={styles.statLabel}>{stat.label}</div>
    </motion.div>
  );
}

export default function KeyStats() {
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.section} ref={ref} aria-label={content.ariaLabel}>
      <div className={styles.bgDecor} />
      <div className="container">
        <div className={styles.grid}>
          {STATS.map((stat, i) => (
            <StatItem key={stat.label} stat={stat} index={i} inView={inView} />
          ))}
        </div>
      </div>
    </section>
  );
}