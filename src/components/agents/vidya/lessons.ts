/**
 * Scripted lessons for the website preview of the Ek Bharat.AI Tutor. The live Tutor builds lessons from the
 * learner's own material through the platform; this page plays fixed, reviewed scripts so it runs with no backend.
 */
import { addHinglish } from './hinglish'

/** hx = Hinglish (Hindi in Roman letters, subject terms in English) */
export type Lang = 'en' | 'hi' | 'hx'
export type BlockType = 'heading' | 'definition' | 'formula' | 'example' | 'list' | 'tip' | 'summary'

export interface Block {
  id: string
  type: BlockType
  text: Record<Lang, string>
  term?: Record<Lang, string>
  /** list items / worked-example steps, revealed one by one */
  steps?: Record<Lang, string[]>
}
export type SegmentKind = 'intro' | 'explain' | 'board' | 'question' | 'tip' | 'summary'
export interface Segment {
  kind: SegmentKind
  say: Record<Lang, string>
  /** board block this sentence introduces or talks about */
  block?: string
  /** for step blocks: which step this sentence presents (1-based) */
  step?: number
}
export interface NoteAnswer {
  q: Record<Lang, string>
  /** grounded answer, cites the sample notes page */
  a: Record<Lang, string>
  page: number
}
export interface Lesson {
  id: string
  subject: Record<Lang, string>
  title: Record<Lang, string>
  level: Record<Lang, string>
  notes: string
  blocks: Block[]
  segments: Segment[]
  check: {
    q: Record<Lang, string>
    options: Record<Lang, string[]>
    correct: number
    cheer: Record<Lang, string>
    support: Record<Lang, string>
  }
  ask: NoteAnswer[]
}

export const LESSONS = addHinglish<unknown>([
  {
    id: 'photosynthesis',
    subject: { en: 'Biology · Class 10', hi: 'जीव विज्ञान · कक्षा 10' },
    title: { en: 'Photosynthesis', hi: 'प्रकाश संश्लेषण' },
    level: { en: 'Beginner friendly', hi: 'शुरुआती स्तर' },
    notes: 'photosynthesis-notes.pdf',
    blocks: [
      { id: 'p-h', type: 'heading', text: { en: 'Photosynthesis', hi: 'प्रकाश संश्लेषण' } },
      {
        id: 'p-def', type: 'definition',
        term: { en: 'Photosynthesis', hi: 'प्रकाश संश्लेषण' },
        text: { en: 'is how green plants make glucose from carbon dioxide and water, using light energy captured by chlorophyll.', hi: 'वह प्रक्रिया है जिसमें हरे पौधे क्लोरोफिल द्वारा पकड़ी गई प्रकाश ऊर्जा से कार्बन डाइऑक्साइड और पानी से ग्लूकोज़ बनाते हैं।' },
      },
      { id: 'p-f', type: 'formula', text: { en: '6CO₂ + 6H₂O  →(light, chlorophyll)→  C₆H₁₂O₆ + 6O₂', hi: '6CO₂ + 6H₂O  →(प्रकाश, क्लोरोफिल)→  C₆H₁₂O₆ + 6O₂' } },
      {
        id: 'p-steps', type: 'list',
        text: { en: 'Two stages', hi: 'दो चरण' },
        steps: {
          en: ['Light reactions (thylakoids): water is split, O₂ is released, ATP and NADPH are made.', 'Calvin cycle (stroma): CO₂ is fixed into glucose using ATP and NADPH.'],
          hi: ['प्रकाश अभिक्रियाएँ (थायलाकॉइड): पानी टूटता है, O₂ निकलती है, ATP और NADPH बनते हैं।', 'केल्विन चक्र (स्ट्रोमा): ATP और NADPH की मदद से CO₂ से ग्लूकोज़ बनता है।'],
        },
      },
      { id: 'p-tip', type: 'tip', text: { en: 'The oxygen released comes from water, not from carbon dioxide.', hi: 'जो ऑक्सीजन निकलती है वह पानी से आती है, कार्बन डाइऑक्साइड से नहीं।' } },
    ],
    segments: [
      { kind: 'intro', block: 'p-h', say: { en: 'Namaste! I am Vidya. Today we will understand photosynthesis, step by step.', hi: 'नमस्ते! मैं विद्या हूँ। आज हम प्रकाश संश्लेषण को कदम दर कदम समझेंगे।' } },
      { kind: 'board', block: 'p-def', say: { en: 'Photosynthesis is how green plants make their own food. They turn carbon dioxide and water into glucose.', hi: 'प्रकाश संश्लेषण वह तरीका है जिससे हरे पौधे अपना भोजन खुद बनाते हैं। वे कार्बन डाइऑक्साइड और पानी को ग्लूकोज़ में बदलते हैं।' } },
      { kind: 'explain', say: { en: 'The energy for this comes from light, captured by the green pigment chlorophyll.', hi: 'इसके लिए ऊर्जा प्रकाश से आती है, जिसे हरा वर्णक क्लोरोफिल पकड़ता है।' } },
      { kind: 'board', block: 'p-f', say: { en: 'Here is the balanced equation. Six carbon dioxide and six water give one glucose and six oxygen.', hi: 'यह संतुलित समीकरण है। छह कार्बन डाइऑक्साइड और छह पानी से एक ग्लूकोज़ और छह ऑक्सीजन बनती है।' } },
      { kind: 'board', block: 'p-steps', step: 1, say: { en: 'It happens in two stages. First, the light reactions split water and release oxygen.', hi: 'यह दो चरणों में होता है। पहले, प्रकाश अभिक्रियाएँ पानी को तोड़ती हैं और ऑक्सीजन छोड़ती हैं।' } },
      { kind: 'board', block: 'p-steps', step: 2, say: { en: 'Then the Calvin cycle uses that energy to fix carbon dioxide into glucose.', hi: 'फिर केल्विन चक्र उस ऊर्जा से कार्बन डाइऑक्साइड को ग्लूकोज़ में बदलता है।' } },
      { kind: 'tip', block: 'p-tip', say: { en: 'Remember this exam point: the oxygen comes from water, not from carbon dioxide.', hi: 'यह परीक्षा वाली बात याद रखिए: ऑक्सीजन पानी से आती है, कार्बन डाइऑक्साइड से नहीं।' } },
      { kind: 'question', say: { en: 'Now let me check your understanding with one quick question.', hi: 'अब एक छोटे से सवाल से देखते हैं कि आपने कितना समझा।' } },
    ],
    check: {
      q: { en: 'Where does the oxygen released in photosynthesis come from?', hi: 'प्रकाश संश्लेषण में निकलने वाली ऑक्सीजन कहाँ से आती है?' },
      options: { en: ['Carbon dioxide', 'Water', 'Glucose'], hi: ['कार्बन डाइऑक्साइड', 'पानी', 'ग्लूकोज़'] },
      correct: 1,
      cheer: { en: 'Excellent! Yes, the oxygen comes from splitting water in the light reactions.', hi: 'बहुत बढ़िया! हाँ, ऑक्सीजन प्रकाश अभिक्रियाओं में पानी टूटने से आती है।' },
      support: { en: 'Good try! Many students think that. The oxygen actually comes from water, which is split in the light reactions.', hi: 'अच्छी कोशिश! कई विद्यार्थी ऐसा सोचते हैं। असल में ऑक्सीजन पानी से आती है, जो प्रकाश अभिक्रियाओं में टूटता है।' },
    },
    ask: [
      { q: { en: 'Why are leaves green?', hi: 'पत्तियाँ हरी क्यों होती हैं?' }, a: { en: 'Your notes say chlorophyll absorbs mostly red and blue light and reflects green light, so leaves look green.', hi: 'आपके नोट्स के अनुसार क्लोरोफिल ज़्यादातर लाल और नीला प्रकाश सोखता है और हरा प्रकाश लौटा देता है, इसलिए पत्तियाँ हरी दिखती हैं।' }, page: 1 },
      { q: { en: 'Where does the Calvin cycle happen?', hi: 'केल्विन चक्र कहाँ होता है?' }, a: { en: 'According to your notes, the Calvin cycle takes place in the stroma of the chloroplast.', hi: 'आपके नोट्स के अनुसार केल्विन चक्र क्लोरोप्लास्ट के स्ट्रोमा में होता है।' }, page: 2 },
    ],
  },
  {
    id: 'quadratics',
    subject: { en: 'Mathematics · Class 10', hi: 'गणित · कक्षा 10' },
    title: { en: 'Quadratic equations', hi: 'द्विघात समीकरण' },
    level: { en: 'Exam focused', hi: 'परीक्षा केंद्रित' },
    notes: 'algebra-chapter-4.pdf',
    blocks: [
      { id: 'q-h', type: 'heading', text: { en: 'Quadratic equations', hi: 'द्विघात समीकरण' } },
      { id: 'q-def', type: 'definition', term: { en: 'A quadratic equation', hi: 'द्विघात समीकरण' }, text: { en: 'has the form ax² + bx + c = 0, where a ≠ 0. It has at most two roots.', hi: 'का रूप ax² + bx + c = 0 होता है, जहाँ a ≠ 0। इसके अधिकतम दो मूल होते हैं।' } },
      { id: 'q-f', type: 'formula', text: { en: 'x = (−b ± √(b² − 4ac)) / 2a', hi: 'x = (−b ± √(b² − 4ac)) / 2a' } },
      {
        id: 'q-ex', type: 'example', text: { en: 'Worked example: x² − 5x + 6 = 0', hi: 'हल किया गया उदाहरण: x² − 5x + 6 = 0' },
        steps: {
          en: ['Find two numbers that multiply to 6 and add to −5: −2 and −3.', 'Factorise: (x − 2)(x − 3) = 0', 'So x = 2 or x = 3.'],
          hi: ['ऐसी दो संख्याएँ खोजें जिनका गुणनफल 6 और योग −5 हो: −2 और −3।', 'गुणनखंड करें: (x − 2)(x − 3) = 0', 'इसलिए x = 2 या x = 3।'],
        },
      },
      { id: 'q-tip', type: 'tip', text: { en: 'Always check: substitute each root back into the equation.', hi: 'हमेशा जाँचें: हर मूल को वापस समीकरण में रखकर देखें।' } },
    ],
    segments: [
      { kind: 'intro', block: 'q-h', say: { en: 'Namaste! I am Vidya. Let us master quadratic equations together.', hi: 'नमस्ते! मैं विद्या हूँ। चलिए साथ मिलकर द्विघात समीकरण सीखते हैं।' } },
      { kind: 'board', block: 'q-def', say: { en: 'A quadratic equation has the form a x squared plus b x plus c equals zero, where a is not zero.', hi: 'द्विघात समीकरण का रूप होता है a x वर्ग धन b x धन c बराबर शून्य, जहाँ a शून्य नहीं होता।' } },
      { kind: 'board', block: 'q-f', say: { en: 'Any quadratic can be solved with this formula. Notice the plus or minus. That is why there can be two roots.', hi: 'हर द्विघात समीकरण इस सूत्र से हल हो सकता है। धन या ऋण पर ध्यान दीजिए। इसी कारण दो मूल हो सकते हैं।' } },
      { kind: 'board', block: 'q-ex', step: 1, say: { en: 'Let us solve one. For x squared minus five x plus six, we need two numbers that multiply to six and add to minus five.', hi: 'चलिए एक हल करते हैं। x वर्ग ऋण पाँच x धन छह के लिए, हमें ऐसी दो संख्याएँ चाहिए जिनका गुणनफल छह और योग ऋण पाँच हो।' } },
      { kind: 'board', block: 'q-ex', step: 2, say: { en: 'Those are minus two and minus three, so we factorise it like this.', hi: 'वे हैं ऋण दो और ऋण तीन, इसलिए हम ऐसे गुणनखंड करते हैं।' } },
      { kind: 'board', block: 'q-ex', step: 3, say: { en: 'So x equals two, or x equals three.', hi: 'इसलिए x बराबर दो, या x बराबर तीन।' } },
      { kind: 'tip', block: 'q-tip', say: { en: 'Important: always check your answer by putting each root back into the equation.', hi: 'ज़रूरी बात: हर मूल को वापस समीकरण में रखकर अपना उत्तर जाँचिए।' } },
      { kind: 'question', say: { en: 'Your turn. Here is a quick question.', hi: 'अब आपकी बारी। एक छोटा सा सवाल।' } },
    ],
    check: {
      q: { en: 'What are the roots of x² − 7x + 12 = 0?', hi: 'x² − 7x + 12 = 0 के मूल क्या हैं?' },
      options: { en: ['x = 3 and x = 4', 'x = −3 and x = −4', 'x = 2 and x = 6'], hi: ['x = 3 और x = 4', 'x = −3 और x = −4', 'x = 2 और x = 6'] },
      correct: 0,
      cheer: { en: 'Perfect! Three times four is twelve and three plus four is seven, so x is three or four.', hi: 'बिल्कुल सही! तीन गुणा चार बारह है और तीन धन चार सात है, इसलिए x तीन या चार है।' },
      support: { en: 'Almost! Look for two numbers that multiply to twelve and add to seven. That gives three and four.', hi: 'लगभग! ऐसी दो संख्याएँ खोजिए जिनका गुणनफल बारह और योग सात हो। वे हैं तीन और चार।' },
    },
    ask: [
      { q: { en: 'What is the discriminant?', hi: 'विविक्तकर क्या होता है?' }, a: { en: 'Your notes define the discriminant as b² − 4ac. If it is positive there are two real roots, zero gives one repeated root, negative gives none.', hi: 'आपके नोट्स में विविक्तकर b² − 4ac है। धनात्मक होने पर दो वास्तविक मूल, शून्य पर एक दोहराया मूल और ऋणात्मक पर कोई वास्तविक मूल नहीं।' }, page: 3 },
      { q: { en: 'When should I use factorisation?', hi: 'गुणनखंड विधि कब इस्तेमाल करूँ?' }, a: { en: 'Your notes suggest factorising first when the numbers are small integers, and using the formula otherwise.', hi: 'आपके नोट्स के अनुसार जब संख्याएँ छोटे पूर्णांक हों तब पहले गुणनखंड करें, वरना सूत्र का प्रयोग करें।' }, page: 4 },
    ],
  },
]) as Lesson[]
