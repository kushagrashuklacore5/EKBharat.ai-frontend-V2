import { addHinglish } from './hinglish'
import type { Lang } from './lessons'

/**
 * Book pages and assessment items for the website preview. Fixed, reviewed content (no backend); page numbers match
 * the citations used in the live lesson, so a "p. 3" chip anywhere opens page 3 of the book.
 */
export type T = Record<Lang, string>
export type BookBlockType = 'heading' | 'text' | 'definition' | 'formula' | 'list' | 'figure' | 'tip' | 'exam' | 'example' | 'summary'
export interface BookBlock {
  type: BookBlockType
  text: T
  term?: T
  items?: Record<Lang, string[]>
  figure?: 'leaf' | 'parabola'
  /** spoken form when the printed one does not read aloud well */
  say?: T
  /** Vidya's simpler explanation when the student asks about this line */
  ask?: T
}
export interface BookPage { section: T; blocks: BookBlock[] }

export interface Item {
  concept: T
  page: number
  type: 'mcq' | 'numeric' | 'order'
  stem: T
  options?: Record<Lang, string[]>
  correct?: number
  answer?: number
  /** steps in the right order (the screen shows them shuffled by `shuffle`) */
  order?: Record<Lang, string[]>
  shuffle?: number[]
  hints: T[]
  solution: T
  /** what a wrong pick usually means, by option index */
  why?: Record<number, T>
}
export interface Study { book: BookPage[]; items: Item[] }

export const STUDY = addHinglish<unknown>({
  photosynthesis: {
    book: [
      {
        section: { en: 'How plants make food', hi: 'पौधे भोजन कैसे बनाते हैं' },
        blocks: [
          { type: 'heading', text: { en: 'A kitchen powered by light', hi: 'प्रकाश से चलने वाली रसोई' } },
          { type: 'definition', term: { en: 'Photosynthesis', hi: 'प्रकाश संश्लेषण' }, text: { en: 'is how green plants make glucose from carbon dioxide and water, using light energy.', hi: 'वह प्रक्रिया है जिसमें हरे पौधे प्रकाश ऊर्जा से कार्बन डाइऑक्साइड और पानी से ग्लूकोज़ बनाते हैं।' }, ask: { en: 'Think of a leaf as a tiny kitchen. Air and water are the ingredients, sunlight is the stove, and sugar is the dish.', hi: 'पत्ती को एक छोटी रसोई समझिए। हवा और पानी सामग्री हैं, धूप चूल्हा है और शर्करा तैयार व्यंजन।' } },
          { type: 'figure', figure: 'leaf', text: { en: 'What goes in and what comes out of a leaf', hi: 'पत्ती में क्या जाता है और क्या निकलता है' } },
          { type: 'tip', text: { en: 'Chlorophyll absorbs mostly red and blue light and reflects green, so leaves look green.', hi: 'क्लोरोफिल ज़्यादातर लाल और नीला प्रकाश सोखता है और हरा लौटा देता है, इसलिए पत्तियाँ हरी दिखती हैं।' }, ask: { en: 'The colour you see is the colour the leaf does not use. Green light bounces back to your eyes.', hi: 'जो रंग आपको दिखता है, पत्ती वही रंग इस्तेमाल नहीं करती। हरा प्रकाश लौटकर आपकी आँखों तक आता है।' } },
        ],
      },
      {
        section: { en: 'Inside the chloroplast', hi: 'क्लोरोप्लास्ट के अंदर' },
        blocks: [
          { type: 'heading', text: { en: 'Two rooms, two jobs', hi: 'दो कमरे, दो काम' } },
          { type: 'text', text: { en: 'Photosynthesis happens inside chloroplasts. Each one has two working areas.', hi: 'प्रकाश संश्लेषण क्लोरोप्लास्ट के अंदर होता है। हर क्लोरोप्लास्ट में काम के दो हिस्से होते हैं।' } },
          { type: 'definition', term: { en: 'Thylakoids', hi: 'थायलाकॉइड' }, text: { en: 'are stacked membranes that hold chlorophyll. The light reactions happen here.', hi: 'एक के ऊपर एक रखी झिल्लियाँ हैं जिनमें क्लोरोफिल होता है। प्रकाश अभिक्रियाएँ यहीं होती हैं।' }, ask: { en: 'Picture a stack of coins. Each coin is a thylakoid, and it works like a small solar panel.', hi: 'सिक्कों की एक गड्डी सोचिए। हर सिक्का एक थायलाकॉइड है, जो छोटे सोलर पैनल की तरह काम करता है।' } },
          { type: 'definition', term: { en: 'The stroma', hi: 'स्ट्रोमा' }, text: { en: 'is the fluid around them. The Calvin cycle builds sugar here.', hi: 'उनके चारों ओर का द्रव है। केल्विन चक्र यहीं शर्करा बनाता है।' }, ask: { en: 'If the thylakoids are the power plant, the stroma is the factory floor that uses that power.', hi: 'अगर थायलाकॉइड बिजलीघर हैं, तो स्ट्रोमा वह कारखाना है जो उस बिजली का उपयोग करता है।' } },
          { type: 'exam', text: { en: 'A common question: name the site of each stage. Thylakoid for light reactions, stroma for the Calvin cycle.', hi: 'अक्सर पूछा जाता है: हर चरण का स्थान बताइए। प्रकाश अभिक्रियाएँ थायलाकॉइड में, केल्विन चक्र स्ट्रोमा में।' } },
        ],
      },
      {
        section: { en: 'The balanced equation', hi: 'संतुलित समीकरण' },
        blocks: [
          { type: 'heading', text: { en: 'One equation, two stages', hi: 'एक समीकरण, दो चरण' } },
          { type: 'formula', text: { en: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', hi: '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂' }, say: { en: 'Six carbon dioxide and six water give one glucose and six oxygen.', hi: 'छह कार्बन डाइऑक्साइड और छह पानी से एक ग्लूकोज़ और छह ऑक्सीजन बनती है।' }, ask: { en: 'Count the carbons. Glucose has six, so you need six carbon dioxide molecules to supply them.', hi: 'कार्बन गिनिए। ग्लूकोज़ में छह हैं, इसलिए छह कार्बन डाइऑक्साइड चाहिए।' } },
          { type: 'list', text: { en: 'What happens, in order', hi: 'क्रम से क्या होता है' }, items: { en: ['Chlorophyll captures light.', 'Water splits and releases O₂.', 'ATP and NADPH are made.', 'The Calvin cycle builds glucose from CO₂.'], hi: ['क्लोरोफिल प्रकाश पकड़ता है।', 'पानी टूटता है और O₂ निकलती है।', 'ATP और NADPH बनते हैं।', 'केल्विन चक्र CO₂ से ग्लूकोज़ बनाता है।'] }, say: { en: 'First chlorophyll captures light. Then water splits and releases oxygen. Next, A T P and N A D P H are made. Finally, the Calvin cycle builds glucose.', hi: 'पहले क्लोरोफिल प्रकाश पकड़ता है। फिर पानी टूटता है और ऑक्सीजन निकलती है। उसके बाद ए टी पी और एन ए डी पी एच बनते हैं। अंत में केल्विन चक्र ग्लूकोज़ बनाता है।' } },
          { type: 'exam', text: { en: 'The oxygen released comes from water, not from carbon dioxide.', hi: 'निकलने वाली ऑक्सीजन पानी से आती है, कार्बन डाइऑक्साइड से नहीं।' }, ask: { en: 'Water is the molecule that gets split, so its oxygen is the one set free.', hi: 'टूटने वाला अणु पानी है, इसलिए उसी की ऑक्सीजन मुक्त होती है।' } },
        ],
      },
      {
        section: { en: 'What limits the rate', hi: 'दर किन बातों से सीमित होती है' },
        blocks: [
          { type: 'heading', text: { en: 'The slowest step decides', hi: 'सबसे धीमा कारक तय करता है' } },
          { type: 'list', text: { en: 'Three limiting factors', hi: 'तीन सीमाकारी कारक' }, items: { en: ['Light intensity', 'Carbon dioxide concentration', 'Temperature'], hi: ['प्रकाश की तीव्रता', 'कार्बन डाइऑक्साइड की सांद्रता', 'तापमान'] }, say: { en: 'Three things can limit the rate: light intensity, carbon dioxide and temperature.', hi: 'तीन बातें दर को सीमित कर सकती हैं: प्रकाश, कार्बन डाइऑक्साइड और तापमान।' } },
          { type: 'example', text: { en: 'In dim light, adding more CO₂ barely helps: light is the limiting factor, so the rate stays low.', hi: 'कम प्रकाश में ज़्यादा CO₂ देने से खास लाभ नहीं: प्रकाश सीमाकारी है, इसलिए दर कम रहती है।' }, say: { en: 'In dim light, adding more carbon dioxide barely helps. Light is the limiting factor, so the rate stays low.', hi: 'कम प्रकाश में ज़्यादा कार्बन डाइऑक्साइड देने से खास लाभ नहीं होता। प्रकाश सीमाकारी है, इसलिए दर कम रहती है।' }, ask: { en: 'It is like cooking with a weak flame. Extra vegetables do not make dinner arrive faster.', hi: 'यह धीमी आँच पर पकाने जैसा है। ज़्यादा सब्ज़ी डालने से खाना जल्दी नहीं बनता।' } },
          { type: 'summary', text: { en: 'Light in, sugar stored, oxygen out. Light reactions in thylakoids, sugar building in the stroma.', hi: 'प्रकाश अंदर, शर्करा जमा, ऑक्सीजन बाहर। प्रकाश अभिक्रियाएँ थायलाकॉइड में, शर्करा स्ट्रोमा में।' } },
        ],
      },
    ],
    items: [
      {
        concept: { en: 'Source of oxygen', hi: 'ऑक्सीजन का स्रोत' }, page: 3, type: 'mcq',
        stem: { en: 'A plant is given water containing a heavy oxygen label, ¹⁸O. Where will the label appear first?', hi: 'एक पौधे को भारी ऑक्सीजन ¹⁸O वाला पानी दिया गया। यह चिह्न सबसे पहले कहाँ दिखेगा?' },
        options: { en: ['In the oxygen gas released', 'In the glucose made', 'In the carbon dioxide taken in', 'In the chlorophyll'], hi: ['निकली हुई ऑक्सीजन गैस में', 'बने हुए ग्लूकोज़ में', 'ली गई कार्बन डाइऑक्साइड में', 'क्लोरोफिल में'] },
        correct: 0,
        hints: [
          { en: 'What happens to water molecules in the light reactions?', hi: 'प्रकाश अभिक्रियाओं में पानी के अणुओं का क्या होता है?' },
          { en: 'Water is split. Which gas escapes when it splits?', hi: 'पानी टूटता है। टूटने पर कौन सी गैस निकलती है?' },
          { en: 'Key principle: the oxygen a plant releases comes from water.', hi: 'मूल बात: पौधा जो ऑक्सीजन छोड़ता है वह पानी से आती है।' },
        ],
        solution: { en: 'Water is split in the light reactions and its oxygen leaves as O₂ gas, so the label appears in the released oxygen.', hi: 'प्रकाश अभिक्रियाओं में पानी टूटता है और उसकी ऑक्सीजन O₂ गैस बनकर निकलती है, इसलिए चिह्न निकली ऑक्सीजन में दिखेगा।' },
        why: { 1: { en: 'The oxygen atoms in glucose come from carbon dioxide, not from water.', hi: 'ग्लूकोज़ के ऑक्सीजन परमाणु कार्बन डाइऑक्साइड से आते हैं, पानी से नहीं।' }, 2: { en: 'Carbon dioxide is an input here. It does not receive oxygen from the water.', hi: 'यहाँ कार्बन डाइऑक्साइड अंदर जाने वाला पदार्थ है। उसे पानी से ऑक्सीजन नहीं मिलती।' } },
      },
      {
        concept: { en: 'Sequence of stages', hi: 'चरणों का क्रम' }, page: 3, type: 'order',
        stem: { en: 'Tap the steps in the order they happen.', hi: 'चरणों को उस क्रम में दबाइए जिसमें वे होते हैं।' },
        order: { en: ['Chlorophyll captures light', 'Water splits, O₂ is released', 'ATP and NADPH are made', 'Glucose is built from CO₂'], hi: ['क्लोरोफिल प्रकाश पकड़ता है', 'पानी टूटता है, O₂ निकलती है', 'ATP और NADPH बनते हैं', 'CO₂ से ग्लूकोज़ बनता है'] },
        shuffle: [3, 1, 0, 2],
        hints: [
          { en: 'What must arrive before anything else can start?', hi: 'कुछ भी शुरू होने से पहले क्या आना ज़रूरी है?' },
          { en: 'The Calvin cycle needs ATP and NADPH, so it comes after they are made.', hi: 'केल्विन चक्र को ATP और NADPH चाहिए, इसलिए वह उनके बनने के बाद आता है।' },
          { en: 'Light first, then water, then energy carriers, then sugar.', hi: 'पहले प्रकाश, फिर पानी, फिर ऊर्जा वाहक, फिर शर्करा।' },
        ],
        solution: { en: 'Light is captured, water splits, ATP and NADPH form, and then the Calvin cycle uses them to build glucose.', hi: 'प्रकाश पकड़ा जाता है, पानी टूटता है, ATP और NADPH बनते हैं, फिर केल्विन चक्र उनसे ग्लूकोज़ बनाता है।' },
      },
      {
        concept: { en: 'Balanced equation', hi: 'संतुलित समीकरण' }, page: 3, type: 'numeric',
        stem: { en: 'How many molecules of carbon dioxide are needed to make 2 molecules of glucose?', hi: 'ग्लूकोज़ के 2 अणु बनाने के लिए कार्बन डाइऑक्साइड के कितने अणु चाहिए?' },
        answer: 12,
        hints: [
          { en: 'How many carbon atoms are in one glucose, C₆H₁₂O₆?', hi: 'एक ग्लूकोज़ C₆H₁₂O₆ में कितने कार्बन परमाणु हैं?' },
          { en: 'Each CO₂ brings one carbon atom.', hi: 'हर CO₂ एक कार्बन परमाणु लाती है।' },
          { en: 'One glucose needs 6 CO₂. Scale that up for two.', hi: 'एक ग्लूकोज़ को 6 CO₂ चाहिए। अब दो के लिए सोचिए।' },
        ],
        solution: { en: 'One glucose needs 6 CO₂, so two need 2 × 6 = 12.', hi: 'एक ग्लूकोज़ को 6 CO₂ चाहिए, इसलिए दो को 2 × 6 = 12 चाहिए।' },
      },
      {
        concept: { en: 'Where it happens', hi: 'कहाँ होता है' }, page: 2, type: 'mcq',
        stem: { en: 'A poison blocks reactions in the stroma only. Which process stops directly?', hi: 'एक विष केवल स्ट्रोमा की अभिक्रियाएँ रोकता है। कौन सी प्रक्रिया सीधे रुकेगी?' },
        options: { en: ['Splitting of water', 'Building sugar in the Calvin cycle', 'Capture of light by chlorophyll'], hi: ['पानी का टूटना', 'केल्विन चक्र में शर्करा बनना', 'क्लोरोफिल द्वारा प्रकाश पकड़ना'] },
        correct: 1,
        hints: [
          { en: 'Which stage happens in the fluid, and which on the membranes?', hi: 'कौन सा चरण द्रव में होता है और कौन सा झिल्लियों पर?' },
          { en: 'The stroma is the fluid around the thylakoids.', hi: 'स्ट्रोमा थायलाकॉइड के चारों ओर का द्रव है।' },
          { en: 'The Calvin cycle takes place in the stroma.', hi: 'केल्विन चक्र स्ट्रोमा में होता है।' },
        ],
        solution: { en: 'The Calvin cycle runs in the stroma, so sugar building stops directly.', hi: 'केल्विन चक्र स्ट्रोमा में चलता है, इसलिए शर्करा बनना सीधे रुकता है।' },
        why: { 0: { en: 'Water is split at the thylakoid membranes, not in the stroma.', hi: 'पानी थायलाकॉइड झिल्लियों पर टूटता है, स्ट्रोमा में नहीं।' }, 2: { en: 'Chlorophyll sits in the thylakoid membranes.', hi: 'क्लोरोफिल थायलाकॉइड झिल्लियों में होता है।' } },
      },
      {
        concept: { en: 'Limiting factors', hi: 'सीमाकारी कारक' }, page: 4, type: 'mcq',
        stem: { en: 'In very dim light, extra CO₂ does not raise the rate. What is limiting it?', hi: 'बहुत कम प्रकाश में अतिरिक्त CO₂ से दर नहीं बढ़ती। क्या सीमित कर रहा है?' },
        options: { en: ['Carbon dioxide', 'Light intensity', 'Oxygen'], hi: ['कार्बन डाइऑक्साइड', 'प्रकाश की तीव्रता', 'ऑक्सीजन'] },
        correct: 1,
        hints: [
          { en: 'Which input is in short supply in the question?', hi: 'सवाल में कौन सी चीज़ कम है?' },
          { en: 'If adding something does not help, it was not the limit.', hi: 'जिसे बढ़ाने से लाभ न हो, वह सीमा नहीं थी।' },
          { en: 'The factor in shortest supply sets the rate.', hi: 'सबसे कम उपलब्ध कारक दर तय करता है।' },
        ],
        solution: { en: 'CO₂ is already enough. The dim light limits the rate.', hi: 'CO₂ पहले से पर्याप्त है। कम प्रकाश दर को सीमित करता है।' },
        why: { 0: { en: 'Adding CO₂ made no difference, so it cannot be the limit.', hi: 'CO₂ बढ़ाने से फर्क नहीं पड़ा, इसलिए वह सीमा नहीं हो सकती।' } },
      },
    ],
  },
  quadratics: {
    book: [
      {
        section: { en: 'Meeting the quadratic', hi: 'द्विघात से परिचय' },
        blocks: [
          { type: 'heading', text: { en: 'When x is squared', hi: 'जब x का वर्ग आता है' } },
          { type: 'definition', term: { en: 'A quadratic equation', hi: 'द्विघात समीकरण' }, text: { en: 'has the form ax² + bx + c = 0, where a ≠ 0.', hi: 'का रूप ax² + bx + c = 0 होता है, जहाँ a ≠ 0।' }, say: { en: 'A quadratic equation has the form a x squared, plus b x, plus c, equals zero, where a is not zero.', hi: 'द्विघात समीकरण का रूप होता है a x वर्ग धन b x धन c बराबर शून्य, जहाँ a शून्य नहीं होता।' }, ask: { en: 'The x squared term is what makes it quadratic. If a were zero, that term would vanish and only a straight line would remain.', hi: 'x वर्ग वाला पद ही इसे द्विघात बनाता है। a शून्य हो तो वह पद गायब हो जाएगा और सीधी रेखा बचेगी।' } },
          { type: 'figure', figure: 'parabola', text: { en: 'y = x² − 5x + 6 crosses the x-axis at its roots, 2 and 3', hi: 'y = x² − 5x + 6 अपने मूलों 2 और 3 पर x-अक्ष को काटता है' } },
          { type: 'tip', text: { en: 'A root is a value of x that makes the equation true. On the graph, it is where the curve meets the x-axis.', hi: 'मूल x का वह मान है जो समीकरण को सही करता है। ग्राफ़ पर यह वहाँ है जहाँ वक्र x-अक्ष से मिलता है।' } },
        ],
      },
      {
        section: { en: 'The quadratic formula', hi: 'द्विघात सूत्र' },
        blocks: [
          { type: 'heading', text: { en: 'A key for every lock', hi: 'हर ताले की चाबी' } },
          { type: 'formula', text: { en: 'x = (−b ± √(b² − 4ac)) / 2a', hi: 'x = (−b ± √(b² − 4ac)) / 2a' }, say: { en: 'x equals minus b, plus or minus the square root of b squared minus four a c, all over two a.', hi: 'x बराबर ऋण b, धन या ऋण, b वर्ग ऋण चार a c का वर्गमूल, पूरा बटा दो a।' }, ask: { en: 'The plus or minus gives two answers: one to the right of the middle of the curve, and one to the left.', hi: 'धन या ऋण से दो उत्तर मिलते हैं: एक वक्र के बीच से दाईं ओर, एक बाईं ओर।' } },
          { type: 'list', text: { en: 'Use it in three moves', hi: 'तीन कदमों में प्रयोग करें' }, items: { en: ['Write the equation as ax² + bx + c = 0.', 'Read off a, b and c with their signs.', 'Substitute, then simplify.'], hi: ['समीकरण को ax² + bx + c = 0 रूप में लिखें।', 'चिह्नों सहित a, b, c पढ़ें।', 'मान रखें, फिर सरल करें।'] }, say: { en: 'First, write it in standard form. Second, read off a, b and c with their signs. Third, substitute and simplify.', hi: 'पहले मानक रूप में लिखें। दूसरा, चिह्नों सहित a, b, c पढ़ें। तीसरा, मान रखकर सरल करें।' } },
          { type: 'exam', text: { en: 'Most lost marks come from the sign of b. Write −b in brackets.', hi: 'ज़्यादातर अंक b के चिह्न से कटते हैं। −b को कोष्ठक में लिखें।' }, say: { en: 'Most lost marks come from the sign of b. Write minus b in brackets.', hi: 'ज़्यादातर अंक b के चिह्न से कटते हैं। ऋण b को कोष्ठक में लिखें।' } },
        ],
      },
      {
        section: { en: 'The discriminant', hi: 'विविक्तकर' },
        blocks: [
          { type: 'heading', text: { en: 'Know before you solve', hi: 'हल करने से पहले जानिए' } },
          { type: 'definition', term: { en: 'The discriminant', hi: 'विविक्तकर' }, text: { en: 'D = b² − 4ac tells you how many real roots there are.', hi: 'D = b² − 4ac बताता है कि कितने वास्तविक मूल हैं।' }, say: { en: 'The discriminant, b squared minus four a c, tells you how many real roots there are.', hi: 'विविक्तकर, b वर्ग ऋण चार a c, बताता है कि कितने वास्तविक मूल हैं।' }, ask: { en: 'It sits under the square root. A negative number there has no real square root, so there are no real answers.', hi: 'यह वर्गमूल के अंदर होता है। वहाँ ऋणात्मक संख्या का वास्तविक वर्गमूल नहीं होता, इसलिए कोई वास्तविक उत्तर नहीं।' } },
          { type: 'list', text: { en: 'Three cases', hi: 'तीन स्थितियाँ' }, items: { en: ['D > 0: two different real roots', 'D = 0: one repeated root', 'D < 0: no real roots'], hi: ['D > 0: दो अलग वास्तविक मूल', 'D = 0: एक दोहराया मूल', 'D < 0: कोई वास्तविक मूल नहीं'] }, say: { en: 'If D is positive, there are two roots. If it is zero, one repeated root. If it is negative, no real roots.', hi: 'D धनात्मक हो तो दो मूल। शून्य हो तो एक दोहराया मूल। ऋणात्मक हो तो कोई वास्तविक मूल नहीं।' } },
          { type: 'example', text: { en: 'x² − 4x + 4 = 0: D = 16 − 16 = 0, so one repeated root, x = 2.', hi: 'x² − 4x + 4 = 0: D = 16 − 16 = 0, इसलिए एक दोहराया मूल, x = 2।' }, say: { en: 'For x squared minus four x plus four, D is sixteen minus sixteen, which is zero. So there is one repeated root, two.', hi: 'x वर्ग ऋण चार x धन चार के लिए D है सोलह ऋण सोलह, यानी शून्य। इसलिए एक दोहराया मूल है, दो।' } },
        ],
      },
      {
        section: { en: 'Solving by factorisation', hi: 'गुणनखंड से हल' },
        blocks: [
          { type: 'heading', text: { en: 'Break it into two', hi: 'दो हिस्सों में तोड़िए' } },
          { type: 'text', text: { en: 'Try factorising first when the numbers are small integers. Use the formula otherwise.', hi: 'जब संख्याएँ छोटे पूर्णांक हों तो पहले गुणनखंड करें। वरना सूत्र का प्रयोग करें।' } },
          { type: 'example', text: { en: 'x² − 5x + 6 = (x − 2)(x − 3) = 0, so x = 2 or x = 3.', hi: 'x² − 5x + 6 = (x − 2)(x − 3) = 0, इसलिए x = 2 या x = 3।' }, say: { en: 'x squared minus five x plus six becomes x minus two, times x minus three. So x is two or three.', hi: 'x वर्ग ऋण पाँच x धन छह बन जाता है x ऋण दो गुणा x ऋण तीन। इसलिए x दो या तीन है।' }, ask: { en: 'A product is zero only when one of its parts is zero. So set each bracket to zero in turn.', hi: 'गुणनफल तभी शून्य होता है जब उसका कोई भाग शून्य हो। इसलिए हर कोष्ठक को बारी-बारी शून्य रखिए।' } },
          { type: 'tip', text: { en: 'Always check: substitute each root back into the equation.', hi: 'हमेशा जाँचें: हर मूल को वापस समीकरण में रखकर देखें।' } },
          { type: 'summary', text: { en: 'Check D, factorise if it is easy, use the formula if not, and verify every root.', hi: 'D देखें, आसान हो तो गुणनखंड करें, नहीं तो सूत्र लगाएँ, और हर मूल जाँचें।' } },
        ],
      },
    ],
    items: [
      {
        concept: { en: 'Standard form', hi: 'मानक रूप' }, page: 1, type: 'mcq',
        stem: { en: 'For which value of k is kx² + 3x − 1 = 0 not quadratic?', hi: 'k के किस मान पर kx² + 3x − 1 = 0 द्विघात नहीं है?' },
        options: { en: ['k = 1', 'k = 0', 'k = −1'], hi: ['k = 1', 'k = 0', 'k = −1'] }, correct: 1,
        hints: [
          { en: 'Which term makes an equation quadratic?', hi: 'कौन सा पद समीकरण को द्विघात बनाता है?' },
          { en: 'What value of k makes that term disappear?', hi: 'k के किस मान पर वह पद गायब हो जाता है?' },
          { en: 'The condition is a ≠ 0, and here a = k.', hi: 'शर्त है a ≠ 0, और यहाँ a = k।' },
        ],
        solution: { en: 'When k = 0 the x² term vanishes and 3x − 1 = 0 is linear.', hi: 'k = 0 पर x² पद गायब हो जाता है और 3x − 1 = 0 रैखिक है।' },
        why: { 2: { en: 'A negative a is fine. The curve simply opens downwards.', hi: 'ऋणात्मक a चलता है। वक्र बस नीचे की ओर खुलता है।' } },
      },
      {
        concept: { en: 'Discriminant', hi: 'विविक्तकर' }, page: 3, type: 'numeric',
        stem: { en: 'Find the discriminant of 2x² − 3x − 5 = 0.', hi: '2x² − 3x − 5 = 0 का विविक्तकर निकालिए।' }, answer: 49,
        hints: [
          { en: 'What are a, b and c here, with their signs?', hi: 'यहाँ चिह्नों सहित a, b, c क्या हैं?' },
          { en: 'a = 2, b = −3, c = −5.', hi: 'a = 2, b = −3, c = −5।' },
          { en: 'D = b² − 4ac. Minus times minus becomes plus.', hi: 'D = b² − 4ac। ऋण गुणा ऋण धन हो जाता है।' },
        ],
        solution: { en: 'D = (−3)² − 4(2)(−5) = 9 + 40 = 49.', hi: 'D = (−3)² − 4(2)(−5) = 9 + 40 = 49।' },
      },
      {
        concept: { en: 'Nature of roots', hi: 'मूलों की प्रकृति' }, page: 3, type: 'mcq',
        stem: { en: 'What can you say about the roots of x² + 2x + 5 = 0?', hi: 'x² + 2x + 5 = 0 के मूलों के बारे में क्या कह सकते हैं?' },
        options: { en: ['Two different real roots', 'One repeated root', 'No real roots'], hi: ['दो अलग वास्तविक मूल', 'एक दोहराया मूल', 'कोई वास्तविक मूल नहीं'] }, correct: 2,
        hints: [
          { en: 'Which quantity tells you this without solving?', hi: 'बिना हल किए यह कौन सी राशि बताती है?' },
          { en: 'Work out b² − 4ac with a = 1, b = 2, c = 5.', hi: 'a = 1, b = 2, c = 5 से b² − 4ac निकालिए।' },
          { en: 'A negative discriminant means no real roots.', hi: 'ऋणात्मक विविक्तकर का अर्थ कोई वास्तविक मूल नहीं।' },
        ],
        solution: { en: 'D = 4 − 20 = −16. It is negative, so there are no real roots.', hi: 'D = 4 − 20 = −16। यह ऋणात्मक है, इसलिए कोई वास्तविक मूल नहीं।' },
        why: { 0: { en: 'Two real roots need a positive discriminant. Here it is −16.', hi: 'दो वास्तविक मूलों के लिए D धनात्मक चाहिए। यहाँ −16 है।' }, 1: { en: 'A repeated root needs D = 0. Here it is −16.', hi: 'दोहराए मूल के लिए D = 0 चाहिए। यहाँ −16 है।' } },
      },
      {
        concept: { en: 'Solving steps', hi: 'हल के चरण' }, page: 4, type: 'order',
        stem: { en: 'Solve x² − 7x + 12 = 0. Tap the steps in order.', hi: 'x² − 7x + 12 = 0 हल कीजिए। चरणों को क्रम से दबाइए।' },
        order: { en: ['Find numbers with product 12, sum −7', 'Write (x − 3)(x − 4) = 0', 'Set each bracket to zero', 'x = 3 or x = 4'], hi: ['गुणनफल 12, योग −7 वाली संख्याएँ खोजें', '(x − 3)(x − 4) = 0 लिखें', 'हर कोष्ठक को शून्य रखें', 'x = 3 या x = 4'] },
        shuffle: [2, 0, 3, 1],
        hints: [
          { en: 'What do you need before you can write the brackets?', hi: 'कोष्ठक लिखने से पहले क्या चाहिए?' },
          { en: 'The two numbers are −3 and −4.', hi: 'वे दो संख्याएँ −3 और −4 हैं।' },
          { en: 'Numbers, then brackets, then zero, then roots.', hi: 'संख्याएँ, फिर कोष्ठक, फिर शून्य, फिर मूल।' },
        ],
        solution: { en: 'Find −3 and −4, factorise, set each bracket to zero, and read off x = 3 or x = 4.', hi: '−3 और −4 खोजें, गुणनखंड करें, हर कोष्ठक शून्य रखें, और x = 3 या x = 4 पाएँ।' },
      },
      {
        concept: { en: 'Quadratic formula', hi: 'द्विघात सूत्र' }, page: 2, type: 'numeric',
        stem: { en: 'Find the larger root of 2x² − 3x − 5 = 0.', hi: '2x² − 3x − 5 = 0 का बड़ा मूल निकालिए।' }, answer: 2.5,
        hints: [
          { en: 'You already know D = 49. What is its square root?', hi: 'D = 49 आप जानते हैं। इसका वर्गमूल क्या है?' },
          { en: 'For the larger root, use the plus sign.', hi: 'बड़े मूल के लिए धन चिह्न लीजिए।' },
          { en: 'x = (3 + 7) / (2 × 2). Now simplify.', hi: 'x = (3 + 7) / (2 × 2)। अब सरल कीजिए।' },
        ],
        solution: { en: 'x = (3 + 7) / 4 = 10 / 4 = 2.5.', hi: 'x = (3 + 7) / 4 = 10 / 4 = 2.5।' },
      },
    ],
  },
}) as Record<string, Study>
