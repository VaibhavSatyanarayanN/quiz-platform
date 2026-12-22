import React, { useState } from 'react';
import { Link } from 'react-router';
import { MathText } from '@/components/ui/MathText/MathText';
import { formatQuizResultWhatsAppMessage, type WhatsAppLanguage } from '@/lib/utils/whatsapp';
import styles from '../pages/LandingPage.module.css';

type OutputKey = 'jee' | 'hindi' | 'live' | 'whatsapp';

interface OutputOption {
  id: OutputKey;
  label: string;
}

const OUTPUT_INDEX: OutputOption[] = [
  { id: 'jee', label: 'JEE Physics paper' },
  { id: 'hindi', label: 'Hindi Vyakaran quiz' },
  { id: 'live', label: 'Live 6-digit PIN' },
  { id: 'whatsapp', label: 'WhatsApp report' },
];

const JEE_OPTIONS = [
  { key: 'A', formula: '$v_{\\max} = \\sqrt{\\mu r g}$', isCorrect: true },
  { key: 'B', formula: '$v_{\\max} = \\sqrt{r g / \\mu}$', isCorrect: false },
  { key: 'C', formula: '$v_{\\max} = \\mu r g$', isCorrect: false },
  { key: 'D', formula: '$v_{\\max} = \\frac{1}{2}\\mu r g$', isCorrect: false },
];

const HINDI_OPTIONS = [
  { key: 'A', text: 'अत्यधिक (अति + अधिक)', isCorrect: true },
  { key: 'B', text: 'विद्यालय (विद्या + आलय)', isCorrect: false },
  { key: 'C', text: 'महेश (महा + ईश)', isCorrect: false },
  { key: 'D', text: 'सदैव (सदा + एव)', isCorrect: false },
];

const LIVE_ROUNDS = [
  {
    qLabel: 'Question 3 of 12',
    prompt: 'Which gas is liberated at the cathode during electrolysis of brine?',
    answered: 36,
    total: 38,
    bars: [
      { key: 'A', label: 'Hydrogen (H2)', count: 29, pct: 81, isCorrect: true },
      { key: 'B', label: 'Chlorine (Cl2)', count: 5, pct: 14, isCorrect: false },
      { key: 'C', label: 'Oxygen (O2)', count: 2, pct: 5, isCorrect: false },
    ],
  },
  {
    qLabel: 'Question 4 of 12',
    prompt: 'Derivative of $\\sin(2x)$ with respect to $x$ equals:',
    answered: 37,
    total: 38,
    bars: [
      { key: 'A', label: '$2\\cos(2x)$', count: 31, pct: 84, isCorrect: true },
      { key: 'B', label: '$\\cos(2x)$', count: 4, pct: 11, isCorrect: false },
      { key: 'C', label: '$-2\\cos(2x)$', count: 2, pct: 5, isCorrect: false },
    ],
  },
];

export const LivePaperShowcase: React.FC = () => {
  const [activeKey, setActiveKey] = useState<OutputKey>('jee');
  const [jeeChoice, setJeeChoice] = useState<string>('A');
  const [hindiChoice, setHindiChoice] = useState<string | null>('A');
  const [liveRoundIdx, setLiveRoundIdx] = useState<number>(0);
  const [waLang, setWaLang] = useState<WhatsAppLanguage>('en');

  const selectedJee = JEE_OPTIONS.find((opt) => opt.key === jeeChoice);
  const selectedHindi = HINDI_OPTIONS.find((opt) => opt.key === hindiChoice);
  const liveRound = LIVE_ROUNDS[liveRoundIdx];

  const whatsappPreview = formatQuizResultWhatsAppMessage({
    studentName: 'Aarav Sharma',
    quizTitle: 'JEE Main Full Syllabus Mock 04',
    score: 156,
    totalMarks: 180,
    percentage: 86.67,
    correctCount: 41,
    wrongCount: 8,
    unansweredCount: 1,
    negativeMarksDeducted: 8,
    resultUrl: 'inquizia.ai/results/r-4091',
    language: waLang,
  });

  return (
    <div className={styles.showcaseGrid}>
      <div className={styles.showcaseIndexCol}>
        <h2 className={styles.sectionHeading} data-reveal="">
          Four outputs, live
        </h2>
        <p className={styles.showcaseLead} data-reveal="">
          Pick an output to interact with the real exam paper, equation engine, and WhatsApp formatter built into Inquizia AI.
        </p>

        <div className={styles.outputButtons} role="tablist" aria-label="Interactive product outputs">
          {OUTPUT_INDEX.map((item) => {
            const isSelected = activeKey === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`${styles.outputBtn} ${isSelected ? styles.outputBtnActive : ''}`}
                onClick={() => setActiveKey(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.showcaseStage} data-reveal="">
        <div
          key={activeKey}
          data-ui="inquizia-output-sheet"
          className={`${styles.uiSheet} ${
            activeKey === 'whatsapp' ? styles.uiSheetNarrow : ''
          }`}
          role="tabpanel"
        >
          {activeKey === 'jee' && (
            <div className={styles.uiInner}>
              <div className={styles.uiTopRow}>
                <div>
                  <div className={styles.uiTitle}>Mechanics &amp; Circular Motion</div>
                  <div className={styles.uiMeta}>Published v2 · Timed 45 min · Negative marking active</div>
                </div>
                <div className={styles.uiMarksBadge}>+4 / -1</div>
              </div>

              <div className={styles.uiPromptBlock}>
                <div className={styles.uiMetaRow}>
                  <span>Question 4 of 30</span>
                  <span>Single choice · Tap to grade</span>
                </div>
                <p className={styles.uiPromptText}>
                  <MathText text="A car of mass $m$ takes a flat circular turn of radius $r$ with static friction coefficient $\mu$. The maximum safe speed without skidding is:" />
                </p>
              </div>

              <div className={styles.uiOptionsList}>
                {JEE_OPTIONS.map((opt) => {
                  const chosen = jeeChoice === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setJeeChoice(opt.key)}
                      className={`${styles.uiOptionBtn} ${
                        chosen
                          ? opt.isCorrect
                            ? styles.uiOptionCorrect
                            : styles.uiOptionWrong
                          : ''
                      }`}
                    >
                      <span className={styles.uiOptionLetter}>{opt.key}</span>
                      <span className={styles.uiOptionFormula}>
                        <MathText text={opt.formula} />
                      </span>
                      {chosen && (
                        <span className={styles.uiOptionScore}>
                          {opt.isCorrect ? '+4 marks' : '-1 mark'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedJee && (
                <div
                  className={`${styles.uiFeedbackBox} ${
                    selectedJee.isCorrect ? styles.uiFeedbackGood : styles.uiFeedbackBad
                  }`}
                >
                  <strong>
                    {selectedJee.isCorrect
                      ? 'Correct (+4.0 marks awarded)'
                      : 'Incorrect (-1.0 negative mark applied)'}
                  </strong>
                  <span>
                    <MathText text="Centripetal force $\frac{mv^2}{r} \le \mu m g$ solves directly to $v_{\max} = \sqrt{\mu r g}$." />
                  </span>
                </div>
              )}

              <div className={styles.uiFooterBar}>
                <span>Answer key server-locked until submit</span>
                <span>Tab switches logged: 0</span>
              </div>
            </div>
          )}

          {activeKey === 'hindi' && (
            <div className={styles.uiInner}>
              <div className={styles.uiTopRow}>
                <div>
                  <div className={styles.uiTitle}>कक्षा 10 हिन्दी व्याकरण अभ्यास</div>
                  <div className={styles.uiMeta}>AI Question Studio · Devanagari native · +2 / -0.5</div>
                </div>
                <div className={styles.uiMarksBadge}>हिन्दी</div>
              </div>

              <div className={styles.uiPromptBlock}>
                <div className={styles.uiMetaRow}>
                  <span>प्रश्न 2 / 20</span>
                  <span>सही विकल्प चुनें</span>
                </div>
                <p className={styles.uiPromptText}>
                  निम्नलिखित में से किस शब्द में &lsquo;यण संधि&rsquo; का सही उदाहरण है?
                </p>
              </div>

              <div className={styles.uiOptionsList}>
                {HINDI_OPTIONS.map((opt) => {
                  const chosen = hindiChoice === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setHindiChoice(opt.key)}
                      className={`${styles.uiOptionBtn} ${
                        chosen
                          ? opt.isCorrect
                            ? styles.uiOptionCorrect
                            : styles.uiOptionWrong
                          : ''
                      }`}
                    >
                      <span className={styles.uiOptionLetter}>{opt.key}</span>
                      <span className={styles.uiOptionFormula}>{opt.text}</span>
                      {chosen && (
                        <span className={styles.uiOptionScore}>
                          {opt.isCorrect ? '+2 अंक' : '-0.5 अंक'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedHindi && (
                <div
                  className={`${styles.uiFeedbackBox} ${
                    selectedHindi.isCorrect ? styles.uiFeedbackGood : styles.uiFeedbackBad
                  }`}
                >
                  <strong>
                    {selectedHindi.isCorrect
                      ? 'सही उत्तर (+2 अंक)'
                      : 'गलत उत्तर (-0.5 नेगेटिव मार्किंग)'}
                  </strong>
                  <span>
                    अति + अधिक = अत्यधिक (इ + अ = य), इसलिए यह यण स्वर संधि का उदाहरण है।
                  </span>
                </div>
              )}

              <div className={styles.uiFooterBar}>
                <span>Devanagari Read-Aloud supported</span>
                <span>Offline Android sync ready</span>
              </div>
            </div>
          )}

          {activeKey === 'live' && (
            <div className={styles.uiInner}>
              <div className={styles.uiTopRow}>
                <div>
                  <div className={styles.uiTitle}>Live Classroom Host Console</div>
                  <div className={styles.uiMeta}>Batch 12A · Teacher-paced · {liveRound.answered} of {liveRound.total} answered</div>
                </div>
                <code className={styles.uiPinCode}>842 190</code>
              </div>

              <div className={styles.uiPromptBlock}>
                <div className={styles.uiMetaRow}>
                  <span>{liveRound.qLabel}</span>
                  <button
                    type="button"
                    className={styles.uiInlineAction}
                    onClick={() => setLiveRoundIdx((prev) => (prev === 0 ? 1 : 0))}
                  >
                    Switch live question
                  </button>
                </div>
                <p className={styles.uiPromptText}>
                  <MathText text={liveRound.prompt} />
                </p>
              </div>

              <div className={styles.uiBarsList}>
                {liveRound.bars.map((bar) => (
                  <div key={bar.key} className={styles.uiBarRow}>
                    <div className={styles.uiBarHeader}>
                      <span>
                        <strong>{bar.key}.</strong> <MathText text={bar.label} />
                      </span>
                      <span className={styles.uiBarNumbers}>
                        {bar.count} students ({bar.pct}%)
                      </span>
                    </div>
                    <div className={styles.uiBarTrack}>
                      <div
                        className={`${styles.uiBarFill} ${
                          bar.isCorrect ? styles.uiBarFillCorrect : ''
                        }`}
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.uiFooterBar}>
                <span>Students join at /live without installing an app</span>
                <Link to="/live" className={styles.uiFooterLink}>
                  Open live PIN page
                </Link>
              </div>
            </div>
          )}

          {activeKey === 'whatsapp' && (
            <div className={styles.uiInner}>
              <div className={styles.uiTopRow}>
                <div>
                  <div className={styles.uiTitle}>WhatsApp Parent Scorecard</div>
                  <div className={styles.uiMeta}>Dispatched to +91 98111 22233</div>
                </div>
                <div className={styles.uiLangToggle} role="group" aria-label="Report language">
                  <button
                    type="button"
                    onClick={() => setWaLang('en')}
                    className={`${styles.uiLangBtn} ${waLang === 'en' ? styles.uiLangBtnActive : ''}`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaLang('hi')}
                    className={`${styles.uiLangBtn} ${waLang === 'hi' ? styles.uiLangBtnActive : ''}`}
                  >
                    हिन्दी
                  </button>
                </div>
              </div>

              <div className={styles.uiWaBubble}>
                <pre className={styles.uiWaMessage}>{whatsappPreview}</pre>
              </div>

              <div className={styles.uiWaSummary}>
                <div>
                  <span className={styles.uiWaStatLabel}>Net score</span>
                  <strong className={styles.uiWaStatVal}>156 / 180</strong>
                </div>
                <div>
                  <span className={styles.uiWaStatLabel}>Accuracy</span>
                  <strong className={styles.uiWaStatVal}>86.67%</strong>
                </div>
                <div>
                  <span className={styles.uiWaStatLabel}>Penalty</span>
                  <strong className={styles.uiWaStatVal}>-8 marks</strong>
                </div>
              </div>

              <div className={styles.uiFooterBar}>
                <span>1-click WhatsApp link or batch CSV broadcast</span>
                <span>CSV student import included</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
