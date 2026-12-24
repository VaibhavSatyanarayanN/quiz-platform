import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { InquiziaMark } from '@/components/brand/InquiziaLogo';
import { LivePaperShowcase } from '../components/LivePaperShowcase';
import {
  buildCustomPlanMailtoUrl,
  CAPABILITY_ROWS,
  CUSTOM_PLAN_EMAIL,
  CUSTOM_PLAN_PRESETS,
  HERO_SWATCHES,
  LANDING_FAQS,
  LANDING_PLANS,
  TOPUP_PACKS,
  WORKFLOW_STAGES,
} from '../data/landingData';
import styles from './LandingPage.module.css';

interface ChapterTheme {
  bg: string;
  ink: string;
}

const CHAPTER_THEMES: Record<string, ChapterTheme> = {
  workflow: { bg: '#f4f6f7', ink: '#111619' },
  'live-paper': { bg: '#d2e4e9', ink: '#0f2329' },
  features: { bg: '#e6dfd1', ink: '#171614' },
  pricing: { bg: '#183f4b', ink: '#f4f6f7' },
  faq: { bg: '#1b6c80', ink: '#ffffff' },
  cta: { bg: '#111619', ink: '#f4f6f7' },
};

export const LandingPage: React.FC = () => {
  const [showChapterBar, setShowChapterBar] = useState(false);
  const [activeChapter, setActiveChapter] = useState<string>('workflow');
  const [activeCapabilityId, setActiveCapabilityId] = useState<string>(CAPABILITY_ROWS[0].id);
  const [selectedCustomPresetId, setSelectedCustomPresetId] = useState<string>(
    CUSTOM_PLAN_PRESETS[0].id,
  );

  const selectedCustomPreset =
    CUSTOM_PLAN_PRESETS.find((p) => p.id === selectedCustomPresetId) ?? CUSTOM_PLAN_PRESETS[0];
  const customPlanMailtoHref = buildCustomPlanMailtoUrl(selectedCustomPreset);

  useEffect(() => {
    // 1. Choreographed one-time scroll reveals (transform + opacity only)
    const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add(styles.isIn));
    } else {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add(styles.isIn);
              revealObserver.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px 100px 0px', threshold: 0.01 },
      );
      revealEls.forEach((el) => revealObserver.observe(el));

      // 2. Signature move: Colour by chapter (header ink + field follows chapter edge)
      const chapters = Array.from(document.querySelectorAll<HTMLElement>('[data-chapter]'));
      const chapterObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const id = entry.target.getAttribute('data-chapter');
              if (id && CHAPTER_THEMES[id]) {
                setActiveChapter(id);
              }
            }
          }
        },
        { rootMargin: '-12% 0px -75% 0px', threshold: 0 },
      );
      chapters.forEach((ch) => chapterObserver.observe(ch));

      // 3. Highlight active capability anchor inside Pinned heading, passing rows
      const capBlocks = Array.from(document.querySelectorAll<HTMLElement>('[data-capability-id]'));
      const capObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const capId = entry.target.getAttribute('data-capability-id');
              if (capId) setActiveCapabilityId(capId);
            }
          }
        },
        { rootMargin: '-25% 0px -55% 0px', threshold: 0 },
      );
      capBlocks.forEach((b) => capObserver.observe(b));

      const revealVisible = () => {
        const threshold = window.innerHeight + 120;
        for (const el of revealEls) {
          if (!el.classList.contains(styles.isIn) && el.getBoundingClientRect().top < threshold) {
            el.classList.add(styles.isIn);
            revealObserver.unobserve(el);
          }
        }
      };

      const onScroll = () => {
        setShowChapterBar(window.scrollY > window.innerHeight * 0.78);
        revealVisible();
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });

      return () => {
        revealObserver.disconnect();
        chapterObserver.disconnect();
        capObserver.disconnect();
        window.removeEventListener('scroll', onScroll);
      };
    }
  }, []);

  const barTheme = CHAPTER_THEMES[activeChapter] || CHAPTER_THEMES.workflow;

  return (
    <div id="top" className={styles.landingRoot}>
      {/* Signature Move: Colour-by-Chapter Fixed Bar (appears cleanly below the hero) */}
      <nav
        aria-label="Primary actions"
        className={`${styles.chapterBar} ${showChapterBar ? styles.chapterBarVisible : ''}`}
        style={{
          backgroundColor: barTheme.bg,
          color: barTheme.ink,
        }}
      >
        <div className={styles.chapterBarInner}>
          <a href="#top" className={styles.chapterBrand}>
            <InquiziaMark size={22} />
            <span className={styles.chapterBrandName}>Inquizia AI</span>
          </a>

          <div className={styles.chapterLinks}>
            <a href="#workflow" className={styles.chapterLink}>
              Workflow
            </a>
            <a href="#live-paper" className={styles.chapterLink}>
              Live paper
            </a>
            <a href="#pricing" className={styles.chapterLink}>
              Plans
            </a>
            <Link to="/live" className={styles.chapterLink}>
              Enter PIN
            </Link>
            <Link to="/login" className={styles.chapterLink}>
              Sign in
            </Link>
            <Link to="/register" className={styles.chapterNavCta}>
              Start free
            </Link>
          </div>
        </div>
      </nav>

      {/* ====================================================================
          HERO: Swatch column beside the view
          ==================================================================== */}
      <header className={styles.heroFrame}>
        <div className={styles.heroPanel}>
          <img
            src="/images/landing/hero-study-hall.jpg"
            width={1408}
            height={768}
            fetchPriority="high"
            decoding="async"
            alt="Students focusing at sunlit oak desks inside a modern study hall beneath a calm slate-teal wall"
            className={styles.heroImage}
          />
          <div className={styles.heroScrim} aria-hidden="true" />

          <div className={styles.heroTopRow}>
            <a href="#top" className={styles.heroWordmark}>
              <InquiziaMark size={28} />
              <span className={styles.heroWordmarkText}>Inquizia AI</span>
            </a>

            <div className={styles.heroTopLinks}>
              <Link to="/live" className={styles.heroTopLink}>
                Enter live PIN
              </Link>
              <Link to="/login" className={styles.heroTopLink}>
                Sign in
              </Link>
            </div>
          </div>

          <div className={styles.heroHeadlineWrap}>
            <h1 className={styles.heroHeadline}>
              <span className={styles.lineMask}>
                <span className={styles.lineReveal} style={{ '--line-i': 0 } as React.CSSProperties}>
                  Tests built from
                </span>
              </span>
              <span className={styles.lineMask}>
                <span className={styles.lineReveal} style={{ '--line-i': 1 } as React.CSSProperties}>
                  your syllabus.
                </span>
              </span>
            </h1>
          </div>

          <div className={styles.heroBottomRow}>
            <p className={styles.heroSupport}>
              Draft Hindi and KaTeX quizzes with AI, run 6-digit live classroom sessions, and send graded scores straight to parents on WhatsApp.
            </p>
            <div className={styles.heroActionWrap}>
              <Link to="/register" className={styles.heroPrimaryBtn}>
                Start free
              </Link>
            </div>
          </div>
        </div>

        <nav className={styles.swatchColumn} aria-label="Chapter navigation">
          {HERO_SWATCHES.map((swatch, idx) => (
            <a
              key={swatch.id}
              href={swatch.href}
              className={styles.swatchBlock}
              style={
                {
                  backgroundColor: swatch.bg,
                  color: swatch.ink,
                  '--swatch-i': idx,
                } as React.CSSProperties
              }
            >
              <span className={styles.swatchLabel}>{swatch.label}</span>
            </a>
          ))}
        </nav>
      </header>

      <main>
        {/* ==================================================================
            CHAPTER 1: How it works: Tiles that grow
            ================================================================== */}
        <section
          id="workflow"
          data-chapter="workflow"
          className={styles.chapterWorkflow}
        >
          <div className={styles.container}>
            <p className={styles.mobileLeadNote}>
              Draft Hindi and KaTeX quizzes with AI, run 6-digit live classroom sessions, and send graded scores straight to parents on WhatsApp.
            </p>

            <div className={styles.workflowHeaderArea} data-reveal="">
              <h2 className={styles.sectionHeading}>From notes to report</h2>
              <p className={styles.workflowIntro}>
                Every assessment moves cleanly through three stages inside one multi-tenant workspace for coaching institutes, schools, and teachers.
              </p>
            </div>

            <div className={styles.growingTilesGrid}>
              {WORKFLOW_STAGES.map((stage, idx) => (
                <article
                  key={stage.id}
                  className={`${styles.growingTileCol} ${
                    stage.sizeClass === 'small'
                      ? styles.tileSpanSmall
                      : stage.sizeClass === 'medium'
                        ? styles.tileSpanMedium
                        : styles.tileSpanLarge
                  }`}
                  data-reveal=""
                  style={{ '--stagger-i': idx } as React.CSSProperties}
                >
                  <div
                    className={`${styles.growingTileFrame} ${
                      stage.sizeClass === 'small'
                        ? styles.tileHeightSmall
                        : stage.sizeClass === 'medium'
                          ? styles.tileHeightMedium
                          : styles.tileHeightLarge
                    }`}
                    style={{ backgroundColor: stage.tileBg }}
                  >
                    <img
                      src={stage.image}
                      width={stage.width}
                      height={stage.height}
                      loading="lazy"
                      decoding="async"
                      alt={stage.imageAlt}
                      className={styles.tileImage}
                    />
                  </div>
                  <h3 className={styles.tileTitle}>{stage.title}</h3>
                  <p className={styles.tileSummary}>{stage.summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ==================================================================
            CHAPTER 2: Showcase: Output index, live sheet (THE ONE LIVE THING)
            ================================================================== */}
        <section
          id="live-paper"
          data-chapter="live-paper"
          className={styles.chapterShowcase}
        >
          <div className={styles.container}>
            <LivePaperShowcase />
          </div>
        </section>

        {/* ==================================================================
            CHAPTER 3: Capabilities: Pinned heading, passing rows
            ================================================================== */}
        <section
          id="features"
          data-chapter="features"
          className={styles.chapterFeatures}
        >
          <div className={styles.container}>
            <div className={styles.capabilitiesGrid}>
              <div className={styles.capabilitiesStickyCol}>
                <h2 className={styles.capabilitiesHeading}>
                  Built for
                  <br />
                  coaching
                </h2>
                <p className={styles.capabilitiesIntro}>
                  Designed around real Indian classrooms: budget Android phones, weak 4G signal, parent WhatsApp updates, and Sunday mock tests.
                </p>
                <nav className={styles.capabilitiesIndex} aria-label="Capability list">
                  {CAPABILITY_ROWS.map((item) => (
                    <a
                      key={item.id}
                      href={`#cap-${item.id}`}
                      className={`${styles.capabilitiesIndexLink} ${
                        activeCapabilityId === item.id ? styles.capabilitiesIndexLinkActive : ''
                      }`}
                    >
                      {item.title}
                    </a>
                  ))}
                </nav>
              </div>

              <div className={styles.capabilitiesRowsCol}>
                {CAPABILITY_ROWS.map((item, idx) => {
                  const isReversed = idx % 2 === 1;
                  return (
                    <article
                      key={item.id}
                      id={`cap-${item.id}`}
                      data-capability-id={item.id}
                      className={styles.capabilityBlock}
                      data-reveal=""
                    >
                      <h3 className={styles.capabilityTitle}>{item.title}</h3>
                      <div
                        className={`${styles.capabilityRowBody} ${
                          isReversed ? styles.capabilityRowReversed : ''
                        }`}
                      >
                        <div className={styles.capabilityMediaWrap}>
                          <img
                            src={item.image}
                            width={item.width}
                            height={item.height}
                            loading="lazy"
                            decoding="async"
                            alt={item.imageAlt}
                            className={styles.capabilityPhoto}
                          />
                        </div>
                        <ul className={styles.capabilityPoints}>
                          {item.points.map((point) => (
                            <li key={point} className={styles.capabilityPointItem}>
                              {point}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================
            CHAPTER 4: Pricing: Plans that step up
            ================================================================== */}
        <section
          id="pricing"
          data-chapter="pricing"
          className={styles.chapterPricing}
        >
          <div className={styles.container}>
            <div className={styles.pricingHeaderArea} data-reveal="">
              <h2 className={styles.pricingHeading}>Honest rupee plans</h2>
              <p className={styles.pricingSub}>
                Pay monthly via Razorpay UPI or cards. Start on a 14-day pilot with zero credit card required.
              </p>
            </div>

            <div className={styles.pricingBarGrid}>
              {LANDING_PLANS.map((plan) => (
                <article
                  key={plan.code}
                  className={`${styles.pricingTile} ${styles[plan.stepHeight]}`}
                  style={{
                    backgroundColor: plan.tileBg,
                    color: plan.tileInk,
                  }}
                >
                  <div className={styles.pricingTileBody}>
                    <h3 className={styles.planName}>{plan.name}</h3>
                    <div className={styles.planPriceRow}>
                      <span className={styles.planPrice}>{plan.price}</span>
                      <span className={styles.planInterval}>{plan.interval}</span>
                    </div>
                    <ul className={styles.planList}>
                      {plan.highlights.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to="/register"
                    className={styles.planBottomStrip}
                    style={{
                      backgroundColor: plan.stripBg,
                      color: plan.stripInk,
                    }}
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              ))}
            </div>

            <div className={styles.pricingExtras}>
              <div className={styles.topUpBand}>
                <h3 className={styles.extrasTitle}>Rollover AI credit top-ups</h3>
                <p className={styles.extrasSub}>
                  Hit a busy pre-board or mock-test week? Top up extra AI runs anytime without upgrading seats. Unused top-up credits roll over indefinitely.
                </p>
                <div className={styles.topUpRow}>
                  {TOPUP_PACKS.map((pack) => (
                    <div key={pack.name} className={styles.topUpItem}>
                      <span className={styles.topUpName}>{pack.name}</span>
                      <strong className={styles.topUpPrice}>{pack.price}</strong>
                      <span className={styles.topUpNote}>{pack.note}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.enterpriseBand}>
                <h3 className={styles.extrasTitle}>Custom multi-branch plans</h3>
                <p className={styles.extrasSub}>
                  Running 2,000+ students or needing 600+ monthly AI runs? Select your scale and email us directly for custom student caps, dedicated quotas, and annual NEFT or UPI invoicing.
                </p>

                <div
                  className={styles.customPresetRow}
                  role="group"
                  aria-label="Select institute scale for custom plan email"
                >
                  {CUSTOM_PLAN_PRESETS.map((preset) => {
                    const isSelected = preset.id === selectedCustomPreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedCustomPresetId(preset.id)}
                        className={`${styles.customPresetBtn} ${
                          isSelected ? styles.customPresetBtnActive : ''
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className={styles.enterpriseActionRow}>
                  <a href={customPlanMailtoHref} className={styles.enterpriseBtn}>
                    Email for custom plan
                  </a>
                  <a href={customPlanMailtoHref} className={styles.enterpriseMailLink}>
                    {CUSTOM_PLAN_EMAIL}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================
            CHAPTER 5: FAQ: A band per question
            ================================================================== */}
        <section id="faq" data-chapter="faq" className={styles.chapterFaq}>
          <div className={styles.faqHeadingBand}>
            <div className={styles.container}>
              <h2 className={styles.faqMainHeading} data-reveal="">
                Common questions
              </h2>
            </div>
          </div>

          {LANDING_FAQS.map((item, idx) => (
            <div
              key={item.id}
              className={idx % 2 === 0 ? styles.faqBandEven : styles.faqBandOdd}
            >
              <div className={styles.container}>
                <div className={styles.faqRowGrid}>
                  <h3 className={styles.faqQuestion}>{item.question}</h3>
                  <p className={styles.faqAnswer}>{item.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* ==================================================================
            CHAPTER 6: CTA: The idea again, inverted
            ================================================================== */}
        <section data-chapter="cta" className={styles.chapterCta}>
          <div className={styles.ctaInner}>
            <h2 className={styles.ctaHeadline}>
              Every test,
              <br />
              one studio.
            </h2>

            <div className={styles.ctaBottomRow}>
              <p className={styles.ctaSupport}>
                Create AI quizzes, launch live 6-digit PIN rooms, and send graded reports on WhatsApp.
              </p>
              <div className={styles.ctaBtnCol}>
                <Link to="/register" className={styles.ctaPrimaryBtn}>
                  Start free
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ====================================================================
          CHAPTER 7: Footer: Name first, places under it
          ==================================================================== */}
      <footer data-chapter="cta" className={styles.chapterFooter}>
        <div className={styles.container}>
          <div className={styles.footerMegaName} aria-hidden="true">
            INQUIZIA AI
          </div>

          <div className={styles.footerColumns}>
            <div className={styles.footerPrimaryLinks}>
              <Link to="/register" className={styles.footerBigLink}>
                Start free
              </Link>
              <Link to="/live" className={styles.footerBigLink}>
                Enter live PIN
              </Link>
              <Link to="/login" className={styles.footerBigLink}>
                Sign in
              </Link>
              <a href={customPlanMailtoHref} className={styles.footerBigLink}>
                Contact for custom plans
              </a>
            </div>

            <div className={styles.footerNavGrid}>
              <div className={styles.footerNavCol}>
                <span className={styles.footerColHeading}>Product</span>
                <a href="#workflow" className={styles.footerSmallLink}>
                  How it works
                </a>
                <a href="#live-paper" className={styles.footerSmallLink}>
                  Live exam paper
                </a>
                <a href="#features" className={styles.footerSmallLink}>
                  Capabilities
                </a>
              </div>

              <div className={styles.footerNavCol}>
                <span className={styles.footerColHeading}>Pricing</span>
                <a href="#pricing" className={styles.footerSmallLink}>
                  Rupee plans
                </a>
                <a href="#pricing" className={styles.footerSmallLink}>
                  AI credit top-ups
                </a>
                <a href={customPlanMailtoHref} className={styles.footerSmallLink}>
                  Custom plan inquiry
                </a>
                <a href="#faq" className={styles.footerSmallLink}>
                  Common questions
                </a>
              </div>

              <div className={styles.footerNavCol}>
                <span className={styles.footerColHeading}>Access</span>
                <Link to="/live" className={styles.footerSmallLink}>
                  Join with 6-digit PIN
                </Link>
                <Link to="/login" className={styles.footerSmallLink}>
                  Educator workspace
                </Link>
                <Link to="/register" className={styles.footerSmallLink}>
                  Register institute
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.footerLegalRow}>
            <span>Inquizia AI. Built for coaching institutes, schools, and educators across India.</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
              <Link to="/privacy" className={styles.footerSmallLink}>
                Privacy
              </Link>
              <Link to="/terms" className={styles.footerSmallLink}>
                Terms
              </Link>
              <Link to="/refund-policy" className={styles.footerSmallLink}>
                Refunds
              </Link>
              <Link to="/contact" className={styles.footerSmallLink}>
                Contact
              </Link>
              <a href="#top" className={styles.footerSmallLink}>
                Back to top
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
