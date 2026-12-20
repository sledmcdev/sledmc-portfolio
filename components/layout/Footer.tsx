import Link from "next/link";
import { MapPin, Phone, Mail, Linkedin, Facebook, Youtube, ArrowUpRight } from "lucide-react";
import { COMPANY } from "@/lib/data";
import footer from "@/data/site/footer.json";
import nav from "@/data/site/navigation.json";
import BrandEmblem from "@/components/shared/BrandEmblem";
import LionMotif from "@/components/shared/LionMotif";
import RegisteredStamp from "@/components/shared/RegisteredStamp";
import styles from "./Footer.module.css";
import BrandWordmark from "@/components/shared/BrandWordmark";

const SOCIALS = [
  { key: "linkedin", Icon: Linkedin },
  { key: "facebook", Icon: Facebook },
  { key: "youtube", Icon: Youtube },
] as const;
const telHref = (n: string) => `tel:${n.replace(/[^+\d]/g, "")}`;

export default function Footer() {
  return (
    <footer className={styles.footer}>
      {/* CTA Band */}
      <div className={styles.ctaBand}>
        <div className="container">
          <div className={styles.ctaInner}>
            <div>
              <span className="mono-eyebrow" style={{ marginBottom: 12 }}>{footer.ctaBand.eyebrow}</span>
              <h2 className={styles.ctaTitle}>{footer.ctaBand.title}</h2>
              <p className={styles.ctaSubtitle}>{footer.ctaBand.subtitle}</p>
            </div>
            <div className={styles.ctaButtons}>
              {footer.ctaBand.buttons.map((b) => (
                <Link
                  key={b.label}
                  href={b.href}
                  className={`${styles.mainCtaBtn} ${
                    b.variant === "secondary" ? styles.secondaryCtaBtn : ""
                  }`}
                >
                  {b.label} <ArrowUpRight size={18} />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer */}
      <div className={styles.main}>
        {/* Curved top-left edge with gold swoosh — the header's lower curve, mirrored */}
        <svg className={styles.wave} viewBox="0 0 1440 44" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.waveGold} d="M0 16 C150 12 260 4 380 2 C270 12 170 26 90 36 C55 40 25 43 0 44 Z" />
          <path className={styles.waveFill} d="M0 0 H1440 V0 H520 C380 0 300 6 220 12 C140 19 70 25 0 27 Z" />
        </svg>
        <BrandWordmark decorative className={styles.watermark} />
        <LionMotif width={320} opacity={0.06} className={styles.lion} />
        <div className="container">
          <div className={styles.grid}>
            {/* Brand Column */}
            <div className={styles.brandCol}>
              <Link href="/" className={styles.logo}>
                <div className={styles.logoWrapper}>
                  <BrandEmblem className={styles.logoImg} />
                </div>
                <div className={styles.logoText}>
                  <BrandWordmark alt={nav.logo.title} className={styles.wordmark} />
                  <div className={styles.logoSub}>{nav.logo.tagline}</div>
                </div>
              </Link>
              <div className={styles.socials}>
                {/* A network shows only once its URL is filled in company.json */}
                {SOCIALS.filter(({ key }) => COMPANY[key]).map(({ key, Icon }) => (
                  <a
                    key={key}
                    href={COMPANY[key]}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={footer.socialLabels[key]}
                    className={styles.socialLink}
                  >
                    <Icon size={16} />
                  </a>
                ))}
              </div>
              <a href={`mailto:${COMPANY.email}`} className={styles.contactItem}>
                <Mail size={14} /> {COMPANY.email}
              </a>
            </div>

            {footer.columns.map((col) => (
              <div key={col.title} className={styles.linkCol}>
                <h3 className={styles.colTitle}>{col.title}</h3>
                <ul className={styles.linkList}>
                  {/* Insights is hidden for now — delete the .filter(...) to bring it back. */}
                  {col.links.filter((l) => l.href !== "/insights").map((l) => (
                    <li key={l.label}>
                      <Link href={l.href} className={styles.footerLink}>{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Contact details: Italy and Sri Lanka */}
          <div className={styles.offices}>
            {footer.offices.map((office) => (
              <div key={office.name} className={styles.contact}>
                <div>
                  <h3 className={styles.officeName}>{office.name}</h3>
                  {office.role && <p className={styles.officeRole}>{office.role}</p>}
                </div>
                {office.phones.map((phone) => (
                  <a key={phone} href={telHref(phone)} className={styles.contactItem}>
                    <Phone size={14} /> {phone}
                  </a>
                ))}
                {office.email && (
                  <a href={`mailto:${office.email}`} className={styles.contactItem}>
                    <Mail size={14} /> {office.email}
                  </a>
                )}
                <div className={styles.contactItem}>
                  <MapPin size={14} /> {office.address}
                </div>
              </div>
            ))}
            <RegisteredStamp className={styles.stamp} />
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className={styles.bottomBar}>
        <div className="container">
          <div className={styles.bottomInner}>
            <p className={styles.copyright}>
              © {Math.max(2027, new Date().getFullYear())} {footer.copyright}
            </p>
            <div className={styles.legalLinks}>
              {footer.legalLinks.map((l) => (
                <Link key={l.label} href={l.href} className={styles.legalLink}>{l.label}</Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}