import { useId } from "react";
import { Landmark } from "lucide-react";
import styles from "./RegisteredStamp.module.css";

interface RegisteredStampProps {
  /** Text running around the top of the seal. */
  topText?: string;
  /** Text running around the bottom of the seal. */
  bottomText?: string;
  /** Small lines under the centre icon. */
  centerLines?: string[];
  className?: string;
}

/** Round seal-style trust badge ("Sri Lankan Registered Company"). Pure SVG, so it stays
 *  crisp at any size; its colour follows the theme's gold through currentColor. */
export default function RegisteredStamp({
  topText = "SLEDMC GLOBAL PVT LTD",
  bottomText = "SRI LANKA",
  centerLines = ["REGISTERED", "COMPANY"],
  className = "",
}: RegisteredStampProps) {
  const id = useId().replace(/:/g, "");
  const label = "SLEDMC Global Pvt Ltd, Sri Lankan Registered Company";

  return (
    <div className={`${styles.stamp} ${className}`} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 200 200" className={styles.svg} aria-hidden="true">
        <defs>
          {/* Top arc runs left → right over the top; bottom arc runs left → right under the bottom */}
          <path id={`top-${id}`} d="M 28,100 A 72,72 0 0 1 172,100" />
          <path id={`bot-${id}`} d="M 17,100 A 83,83 0 0 0 183,100" />
        </defs>

        {/* Outer double ring */}
        <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="1" />
        {/* Inner ring around the centre */}
        <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="51" fill="none" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 3" />

        <text className={styles.ringText}>
          <textPath href={`#top-${id}`} startOffset="50%" textAnchor="middle">
            {topText}
          </textPath>
        </text>
        <text className={styles.ringText}>
          <textPath href={`#bot-${id}`} startOffset="50%" textAnchor="middle">
            {bottomText}
          </textPath>
        </text>

        {/* Stars separating the top and bottom text */}
        <text x="19" y="106" className={styles.star} textAnchor="middle">★</text>
        <text x="181" y="106" className={styles.star} textAnchor="middle">★</text>

        {centerLines.map((line, i) => (
          <text key={line} x="100" y={124 + i * 13} className={styles.centerText} textAnchor="middle">
            {line}
          </text>
        ))}
      </svg>
      <Landmark className={styles.icon} strokeWidth={1.8} aria-hidden="true" />
    </div>
  );
}
