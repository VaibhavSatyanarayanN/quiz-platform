import React from 'react';
import { Link, useLocation } from 'react-router';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { Button } from '@/components/ui/Button/Button';
import styles from './LegalPages.module.css';

const SALES_EMAIL =
  (import.meta.env.VITE_CUSTOM_PLAN_EMAIL as string | undefined)?.trim() ||
  'sales@inquizia.ai';
const SUPPORT_EMAIL =
  (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() ||
  SALES_EMAIL;
const LEGAL_EFFECTIVE_DATE = 'December 2026';

interface LegalLayoutProps {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}

const LegalLayout: React.FC<LegalLayoutProps> = ({ eyebrow, title, children }) => {
  const { pathname } = useLocation();

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <Link to="/" className={styles.brandLink} aria-label="Inquizia AI Home">
            <InquiziaLogo size={24} showWordmark />
          </Link>

          <nav className={styles.navLinks} aria-label="Legal navigation">
            <Link
              to="/privacy"
              className={`${styles.navLink} ${pathname === '/privacy' ? styles.navLinkActive : ''}`}
            >
              Privacy
            </Link>
            <Link
              to="/terms"
              className={`${styles.navLink} ${pathname === '/terms' ? styles.navLinkActive : ''}`}
            >
              Terms
            </Link>
            <Link
              to="/refund-policy"
              className={`${styles.navLink} ${pathname === '/refund-policy' ? styles.navLinkActive : ''}`}
            >
              Refunds
            </Link>
            <Link
              to="/contact"
              className={`${styles.navLink} ${pathname === '/contact' ? styles.navLinkActive : ''}`}
            >
              Contact
            </Link>
            <Link to="/login">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.header}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.updated}>Effective Date: {LEGAL_EFFECTIVE_DATE}</p>
        </div>

        <article className={styles.article}>{children}</article>
      </main>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} Inquizia AI · Assessment Platform for Coaching Institutes &amp;
        Schools
      </footer>
    </div>
  );
};

export function PrivacyPolicyPage() {
  return (
    <LegalLayout eyebrow="Legal & Data Protection" title="Privacy Policy">
      <section className={styles.section}>
        <h2>1. Information We Collect</h2>
        <p>
          Inquizia AI collects only the information required to provide multi-tenant educational
          assessment, live classroom quizzes, flashcards, and institutional billing:
        </p>
        <ul>
          <li>
            <strong>Account Information:</strong> Name/username, email address, hashed password
            (Argon2id), role, and optional student or parent phone numbers entered by your institute.
          </li>
          <li>
            <strong>Assessment &amp; Study Data:</strong> Quizzes, questions, reading passages,
            student attempts, scores, timing logs, and integrity telemetry (such as tab-switch
            counts when enabled by the institution).
          </li>
          <li>
            <strong>Billing Records:</strong> Subscription plan status, usage counts, and Razorpay
            subscription/payment reference IDs. We never store raw credit/debit card numbers, CVV,
            or UPI PINs on Inquizia AI servers.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>2. How We Use &amp; Protect Data</h2>
        <p>
          Institutional workspaces are tenant-isolated so students and educators only access
          classrooms, quizzes, and results belonging to their organization. Uploaded PDFs used for
          AI question generation are processed solely to draft your quiz questions and removed from
          temporary worker storage after generation completes.
        </p>
        <p>
          Payments are processed securely by Razorpay Software Private Limited under PCI-DSS
          standards. AI prompts and generated text are processed through configured LLM providers
          solely to fulfill educator requests.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. Student Data &amp; Retention</h2>
        <p>
          Coaching institutes and schools act as the data fiduciary for their enrolled students in
          alignment with India&apos;s Digital Personal Data Protection (DPDP) Act. Organization
          administrators and platform administrators may edit or permanently delete student and
          organization records at any time.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Data Requests &amp; Grievance Contact</h2>
        <p>
          For privacy questions, deletion requests, or compliance inquiries, email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.contactLink}>
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  );
}

export function TermsOfServicePage() {
  return (
    <LegalLayout eyebrow="Legal Agreement" title="Terms of Service">
      <section className={styles.section}>
        <h2>1. Service Overview</h2>
        <p>
          Inquizia AI provides cloud-hosted software for authoring, delivering, grading, and
          analyzing educational assessments, AI-assisted question drafting, live classroom quiz
          sessions, study flashcards, and printable question papers.
        </p>
      </section>

      <section className={styles.section}>
        <h2>2. Account &amp; Institutional Responsibilities</h2>
        <ul>
          <li>
            You are responsible for keeping login credentials confidential and ensuring students and
            teachers enrolled in your organization are authorized to access your workspace.
          </li>
          <li>
            Educators should review all AI-generated questions, formulas, code snippets, and answer
            keys before publishing assessments to learners.
          </li>
          <li>
            You agree not to abuse API endpoints, bypass plan quotas, attempt unauthorized cross-org
            access, or upload unlawful or infringing material.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>3. Subscriptions, Quotas &amp; Billing</h2>
        <p>
          New organizations start with a 14-day free trial. Paid subscriptions (Starter, Institute,
          Pro, and Custom Enterprise plans) renew according to the billing cycle selected at
          checkout via Razorpay or approved enterprise invoicing. Monthly AI generation quotas reset
          each billing cycle; purchased AI top-up credit packs roll over until consumed.
        </p>
      </section>

      <section className={styles.section}>
        <h2>4. Intellectual Property</h2>
        <p>
          Institutes and educators retain ownership of their uploaded study material, custom
          questions, and student records. Inquizia AI retains ownership of the software platform,
          branding, and underlying technology.
        </p>
      </section>

      <section className={styles.section}>
        <h2>5. Contact</h2>
        <p>
          Questions about these terms may be sent to{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.contactLink}>
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalLayout eyebrow="Billing & Subscriptions" title="Cancellation & Refund Policy">
      <section className={styles.section}>
        <h2>1. Free Trial</h2>
        <p>
          Every new institute workspace receives a 14-day free trial so you can evaluate AI quiz
          drafting, Hindi/KaTeX rendering, live sessions, and student testing before paying for a
          subscription.
        </p>
      </section>

      <section className={styles.section}>
        <h2>2. Subscription Cancellations</h2>
        <p>
          Organization administrators can cancel an active subscription at any time from the{' '}
          <strong>Organization → Billing &amp; Plan</strong> page. When cancelled, your workspace
          retains full paid access until the end of the current paid billing period, and no further
          recurring charges will be billed.
        </p>
      </section>

      <section className={styles.section}>
        <h2>3. Refund Eligibility &amp; Timelines</h2>
        <ul>
          <li>
            <strong>Duplicate or Erroneous Charges:</strong> Any accidental duplicate payment or
            technical billing error is refunded 100% upon verification.
          </li>
          <li>
            <strong>New Paid Subscriptions:</strong> If you were charged unexpectedly or are unable
            to use the service due to a verified platform defect within 7 days of initial paid
            activation, contact support for a full or prorated refund review.
          </li>
          <li>
            <strong>AI Credit Top-Up Packs:</strong> Unused top-up credit packs are eligible for a
            refund within 7 days of purchase; partially consumed credit packs are non-refundable.
          </li>
          <li>
            <strong>Processing Time:</strong> Approved refunds are initiated to your original
            payment method via Razorpay within 2 business days and typically reflect in 5–7 business
            days depending on your bank or UPI provider.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>4. Request a Refund</h2>
        <p>
          Email{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.contactLink}>
            {SUPPORT_EMAIL}
          </a>{' '}
          with your organization name, registered email, and Razorpay Payment ID or Subscription ID.
        </p>
      </section>
    </LegalLayout>
  );
}

export function ContactPage() {
  return (
    <LegalLayout eyebrow="Support & Enterprise Sales" title="Contact Inquizia AI">
      <section className={styles.section}>
        <p>
          Reach our team for technical support, billing and refund assistance, Razorpay invoicing,
          or custom multi-branch coaching institute plans (2,000+ students, custom AI quotas,
          dedicated WhatsApp delivery, and annual NEFT/UPI invoicing).
        </p>
      </section>

      <div className={styles.contactGrid}>
        <div className={styles.contactCard}>
          <h3>Product &amp; Technical Support</h3>
          <p>Help with quizzes, student onboarding, account recovery, or bug reports.</p>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Inquizia%20AI%20Support`} className={styles.contactLink}>
            {SUPPORT_EMAIL}
          </a>
        </div>

        <div className={styles.contactCard}>
          <h3>Custom &amp; Enterprise Plans</h3>
          <p>Multi-branch pricing, high-volume AI quotas, and annual NEFT/UPI invoicing.</p>
          <a
            href={`mailto:${SALES_EMAIL}?subject=Inquizia%20AI%20Custom%20Enterprise%20Plan`}
            className={styles.contactLink}
          >
            {SALES_EMAIL}
          </a>
        </div>

        <div className={styles.contactCard}>
          <h3>Billing &amp; Refund Desk</h3>
          <p>Razorpay receipts, GST invoices, subscription changes, and refund requests.</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Inquizia%20AI%20Billing%20%26%20Refund%20Inquiry`}
            className={styles.contactLink}
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>

      <section className={styles.section}>
        <h2>Support Hours &amp; Response Time</h2>
        <p>
          Monday to Saturday, 9:00 AM – 7:00 PM IST. We aim to respond to all support and billing
          emails within 1 business day (within 4 hours for active Institute and Pro subscribers).
        </p>
      </section>
    </LegalLayout>
  );
}
