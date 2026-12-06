"use client";
import React, { useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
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

interface AwardItem {
  year: string;
  title: string;
  issuer: string;
}

function AwardCard3D({
  award,
  Icon,
  index,
}: {
  award: AwardItem;
  Icon: React.ElementType;
  index: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  // 3D Tilt කෝණය
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [20, -20]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-20, 20]);

  // 2D Parallax movement (translateZ වෙනුවට x/y භාවිතා කරන නිසා Icon/Year blur වෙන්නේ නැත)
  const wreathX = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const wreathY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);

  const iconX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const iconY = useTransform(smoothY, [-0.5, 0.5], [-14, 14]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width - 0.5;
    const yPct = (e.clientY - rect.top) / rect.height - 0.5;

    mouseX.set(xPct);
    mouseY.set(yPct);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.1 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={styles.award}
    >
      {/* 3D Tilt Stage */}
      <motion.div
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className={styles.emblemWrapper}
      >
        {/* Layer 1: මැද ඇති රන්වන් වෘත්තාකාර රේඛා දෙක */}
        <div className={styles.outerCircle}>
          <div className={styles.innerCircle} />
        </div>

        {/* Layer 2: 3D Gold Laurel Wreath */}
        <motion.img
          src="/images/award/gold-wreath-3d.png"
          alt=""
          aria-hidden="true"
          style={{ x: wreathX, y: wreathY }}
          className={styles.wreathImg}
        />

        {/* Layer 3: Sharp & Larger Icon + Year (Shine/Glare ඉවත් කර ඇත) */}
        <motion.div
          style={{ x: iconX, y: iconY }}
          className={styles.floatingContent}
        >
          <Icon size={36} strokeWidth={2.1} className={styles.icon} />
          <span className={styles.year}>{award.year}</span>
        </motion.div>
      </motion.div>

      <h3 className={styles.title}>{award.title}</h3>
      <p className={styles.issuer}>{award.issuer}</p>
    </motion.div>
  );
}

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
              <AwardCard3D
                key={award.title}
                award={award}
                Icon={Icon}
                index={i}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}