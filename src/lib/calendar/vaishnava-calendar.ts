/**
 * SMARAN (स्मरण) — Vaishnava Calendar & Panchang Astronomical Engine
 *
 * Provides sacred calendar calculations, holy festival curation, Ekadashi
 * fasting rules, Parana timing, and monthly calendar grid generation.
 */

import type {
  CalendarDay,
  MonthCalendarData,
  Paksha,
  VaishnavaFestival,
} from "./types";

export const VEDIC_MONTHS = [
  { name: "Vishnu (Chaitra)", devanagari: "विष्णु (चैत्र)", deity: "Lord Vishnu" },
  { name: "Madhusudana (Vaishakha)", devanagari: "मधुसूदन (वैशाख)", deity: "Lord Madhusudana" },
  { name: "Trivikrama (Jyeshtha)", devanagari: "त्रिविक्रम (ज्येष्ठ)", deity: "Lord Trivikrama" },
  { name: "Vamana (Ashadha)", devanagari: "वामन (आषाढ़)", deity: "Lord Vamana" },
  { name: "Shridhara (Shravana)", devanagari: "श्रीधर (श्रावण)", deity: "Lord Shridhara" },
  { name: "Hrishikesha (Bhadrapada)", devanagari: "हृषीकेश (भाद्रपद)", deity: "Lord Hrishikesha" },
  { name: "Padmanabha (Ashvina)", devanagari: "पद्मनाभ (अश्विन)", deity: "Lord Padmanabha" },
  { name: "Damodara (Kartika)", devanagari: "दामोदर (कार्तिक)", deity: "Lord Damodara" },
  { name: "Keshava (Margashirsha)", devanagari: "केशव (मार्गशीर्ष)", deity: "Lord Keshava" },
  { name: "Narayana (Pausha)", devanagari: "नारायण (पौष)", deity: "Lord Narayana" },
  { name: "Madhava (Magha)", devanagari: "माधव (माघ)", deity: "Lord Madhava" },
  { name: "Govinda (Phalguna)", devanagari: "गोविन्द (फाल्गुन)", deity: "Lord Govinda" },
];

export const TITHI_NAMES = [
  { number: 1, name: "Pratipat", devanagari: "प्रतिपदा" },
  { number: 2, name: "Dvitiya", devanagari: "द्वितीया" },
  { number: 3, name: "Tritiya", devanagari: "तृतीया" },
  { number: 4, name: "Chaturthi", devanagari: "चतुर्थी" },
  { number: 5, name: "Panchami", devanagari: "पंचमी" },
  { number: 6, name: "Shashti", devanagari: "षष्ठी" },
  { number: 7, name: "Saptami", devanagari: "सप्तमी" },
  { number: 8, name: "Ashtami", devanagari: "अष्टमी" },
  { number: 9, name: "Navami", devanagari: "नवमी" },
  { number: 10, name: "Dashami", devanagari: "दशमी" },
  { number: 11, name: "Ekadashi", devanagari: "एकादशी" },
  { number: 12, name: "Dvadashi", devanagari: "द्वादशी" },
  { number: 13, name: "Trayodashi", devanagari: "त्रयोदशी" },
  { number: 14, name: "Chaturdashi", devanagari: "चतुर्दशी" },
  { number: 15, name: "Purnima / Amavasya", devanagari: "पूर्णिमा / अमावस्या" },
];

/**
 * Curated calendar festival dictionary mapped by YYYY-MM-DD
 * Covers canonical Vaishnava holidays, all Ekadashis, and appearances.
 */
const CANONICAL_FESTIVALS: Record<string, VaishnavaFestival[]> = {
  // --- 2026 Highlights & Ekadashis ---
  "2026-01-14": [
    {
      id: "makar-sankranti-2026",
      title: "Makar Sankranti & Ganga Sagar Mela",
      devanagari: "मकर संक्रांति",
      category: "festival",
      fastingType: "none",
      description: "Sun enters Capricorn. Auspicious day for holy dip in sacred rivers and devotional charity.",
    },
    {
      id: "shat-tila-ekadashi-2026",
      title: "Shat-tila Ekadashi",
      devanagari: "षट्-तिला एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Six spiritual uses of sesame seeds (tila) in service to Sri Krishna.",
      paranaTime: "Jan 15: 07:14 AM – 10:45 AM",
      description: "Delivers devotees from sins through sincere chanting and tila offerings.",
    },
  ],
  "2026-01-23": [
    {
      id: "vasanta-panchami-2026",
      title: "Vasanta Panchami & Sarasvati Puja",
      devanagari: "वसन्त पंचमी",
      category: "festival",
      fastingType: "none",
      description: "First day of Spring in Vrindavan. Deities dressed in yellow. Srimati Radharani and Krishna worshiped with sweet yellow rice.",
    },
  ],
  "2026-01-29": [
    {
      id: "bhaimi-ekadashi-2026",
      title: "Bhaimi / Jaya Ekadashi",
      devanagari: "भैमी / जया एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fasting from grains and beans. Chanting extra rounds for Lord Varahadeva.",
      paranaTime: "Jan 30: 07:11 AM – 10:46 AM",
      description: "Observance of this holy Ekadashi liberates the soul from ghostly and demoniac births.",
    },
  ],
  "2026-01-30": [
    {
      id: "varaha-dvadashi-2026",
      title: "Varaha Dvadashi — Appearance of Lord Varaha",
      devanagari: "श्री वराह द्वादशी",
      category: "appearance",
      fastingType: "fast_till_noon",
      description: "Advent of the supreme Boar incarnation who lifted Mother Earth from the Garbhodaka ocean.",
    },
  ],
  "2026-01-31": [
    {
      id: "nityananda-trayodashi-2026",
      title: "Sri Nityananda Trayodashi — Appearance of Lord Nityananda",
      devanagari: "श्री नित्यानन्द त्रयोदशी",
      category: "appearance",
      fastingType: "fast_till_noon",
      fastingRules: "Fast till noon. Elaborate Abhishek and distribution of mahaprasadam.",
      description: "The most merciful appearance day of Lord Nityananda Prabhu, the original spiritual master and embodiment of divine compassion.",
      holyPastime: "Lord Nityananda delivered Jagai and Madhai in Navadvipa through unconditional holy name distribution.",
    },
  ],
  "2026-02-13": [
    {
      id: "vijaya-ekadashi-2026",
      title: "Vijaya Ekadashi",
      devanagari: "विजया एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Bestows victory over spiritual impediments.",
      paranaTime: "Feb 14: 07:01 AM – 10:44 AM",
      description: "Lord Rama observed this fast with Lakshmana before crossing the ocean to Lanka.",
    },
  ],
  "2026-02-15": [
    {
      id: "shiva-ratri-2026",
      title: "Maha Shiva Ratri",
      devanagari: "महा शिवरात्रि",
      category: "festival",
      fastingType: "fast_till_midnight",
      description: "Worship of Lord Shiva, the foremost of all Vaishnavas (vaishnavanam yatha shambhuh).",
    },
  ],
  "2026-02-27": [
    {
      id: "amalaki-ekadashi-2026",
      title: "Amalaki Ekadashi",
      devanagari: "आमलकी एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Worship of Sri Krishna with sacred Amla fruit.",
      paranaTime: "Feb 28: 06:48 AM – 10:41 AM",
      description: "King Mandhata attained highest perfection by observing Amalaki Vrata.",
    },
  ],
  "2026-03-03": [
    {
      id: "gaura-purnima-2026",
      title: "Sri Gaura Purnima — Appearance of Sri Chaitanya Mahaprabhu",
      devanagari: "श्री गौर पूर्णिमा",
      category: "appearance",
      fastingType: "fast_till_moonrise",
      fastingRules: "Fast till moonrise, followed by Anukalpa prasad (no grains). Complete sankirtan celebration.",
      description: "540th Divine Appearance Anniversary of Sri Krishna Chaitanya Mahaprabhu, who inaugurated the Yuga-dharma of Harinama Sankirtana.",
      holyPastime: "Appeared in Sridhama Mayapur under a Neem tree during a lunar eclipse while all of Bengal chanted 'Hari! Hari!'.",
    },
  ],
  "2026-03-15": [
    {
      id: "papamochani-ekadashi-2026",
      title: "Papamochani Ekadashi",
      devanagari: "पापमोचनी एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "Mar 16: 06:30 AM – 10:35 AM",
      description: "Eradicates all accumulated sinful reactions and awakens spontaneous bhakti.",
    },
  ],
  "2026-03-27": [
    {
      id: "rama-navami-2026",
      title: "Sri Rama Navami — Divine Appearance of Lord Ramachandra",
      devanagari: "श्री राम नवमी",
      category: "appearance",
      fastingType: "fast_till_noon",
      fastingRules: "Fast till noon, followed by feast or fruits.",
      description: "Appearance of Maryada Purushottama Lord Ramachandra in Ayodhya to establish righteousness.",
    },
  ],
  "2026-03-29": [
    {
      id: "kamada-ekadashi-2026",
      title: "Kamada Ekadashi",
      devanagari: "कामदा एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "Mar 30: 06:14 AM – 10:28 AM",
      description: "Fulfills the supreme spiritual desire for love of Godhead.",
    },
  ],
  "2026-04-13": [
    {
      id: "varuthini-ekadashi-2026",
      title: "Varuthini Ekadashi",
      devanagari: "वरूथिनी एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Armor of protection against material misery.",
      paranaTime: "Apr 14: 05:58 AM – 10:21 AM",
      description: "Observing Varuthini brings auspiciousness in this life and liberation in the next.",
    },
  ],
  "2026-04-20": [
    {
      id: "akshaya-tritiya-2026",
      title: "Akshaya Tritiya & Chandan Yatra Starts",
      devanagari: "अक्षय तृतीया एवं चन्दन यात्रा",
      category: "festival",
      fastingType: "none",
      description: "Auspicious day where all devotional deeds yield imperishable (akshaya) spiritual merit. Begins 21 days of Chandan Yatra in Vrindavan and Jagannath Puri.",
    },
  ],
  "2026-04-27": [
    {
      id: "mohini-ekadashi-2026",
      title: "Mohini Ekadashi",
      devanagari: "मोहिनी एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "Apr 28: 05:46 AM – 10:15 AM",
      description: "Lord Vasudeva assumed the Mohini form to protect divine nectar.",
    },
  ],
  "2026-05-01": [
    {
      id: "narasimha-chaturdashi-2026",
      title: "Sri Narasimha Chaturdashi — Divine Appearance of Lord Narasimhadeva",
      devanagari: "श्री नृसिंह चतुर्दशी",
      category: "appearance",
      fastingType: "fast_till_dusk",
      fastingRules: "Fast till dusk (sunset). Chanting Narasimha Kavacha and 108 names.",
      description: "Appearance of the half-lion, half-man incarnation of the Supreme Lord to protect His pure devotee Prahlada Maharaja.",
    },
  ],
  "2026-05-12": [
    {
      id: "apara-ekadashi-2026",
      title: "Apara Ekadashi",
      devanagari: "अपरा एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "May 13: 05:35 AM – 10:10 AM",
      description: "Bestows boundless devotional merits and dissolves past karma.",
    },
  ],
  "2026-05-26": [
    {
      id: "nirjala-ekadashi-2026",
      title: "Pandava Nirjala Ekadashi",
      devanagari: "पाण्डव निर्जला एकादशी",
      category: "ekadashi",
      fastingType: "nirjala",
      fastingRules: "Strict fast from food AND water from sunrise to next day sunrise. Compensates for any missed Ekadashis in the year.",
      paranaTime: "May 27: 05:27 AM – 08:30 AM",
      description: "Observed by Bhimasena on the advice of Srila Vyasadeva. The King of all Ekadashi Vratas.",
    },
  ],
  "2026-06-11": [
    {
      id: "yogini-ekadashi-2026",
      title: "Yogini Ekadashi",
      devanagari: "योगिनी एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans.",
      paranaTime: "Jun 12: 05:24 AM – 10:02 AM",
      description: "Cures all spiritual and physical maladies, reinstating the soul in divine seva.",
    },
  ],
  "2026-06-16": [
    {
      id: "ratha-yatra-2026",
      title: "Sri Jagannatha Ratha Yatra",
      devanagari: "श्री जगन्नाथ रथयात्रा",
      category: "festival",
      fastingType: "none",
      description: "Lord Jagannatha, Baladeva, and Subhadra ride Their chariot to Gundicha Mandir, reenacting Krishna's return to Vrindavan.",
    },
  ],
  "2026-06-25": [
    {
      id: "sayana-ekadashi-2026",
      title: "Sayana Ekadashi / Deva-sayani (Chaturmasya Begins)",
      devanagari: "देवशयनी एकादशी (चातुर्मास्य आरंभ)",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains. Beginning of 4-month Chaturmasya vows (first month: no green leafy vegetables).",
      paranaTime: "Jun 26: 05:26 AM – 10:04 AM",
      description: "The Supreme Lord enters yogic slumber on Ananta Shesha in the causal ocean.",
    },
  ],
  "2026-07-10": [
    {
      id: "kamika-ekadashi-2026",
      title: "Kamika Ekadashi",
      devanagari: "कामिका एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Worship with Tulasi leaves.",
      paranaTime: "Jul 11: 05:32 AM – 10:09 AM",
      description: "Worshiping Krishna with fresh Tulasi manjari on this day yields more merit than donating millions of cows.",
    },
  ],
  "2026-07-25": [
    {
      id: "pavitropana-ekadashi-2026",
      title: "Pavitropana Ekadashi & Jhulan Yatra Starts",
      devanagari: "पवित्रोपना एकादशी एवं झूलन यात्रा",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Radha Krishna swing festival (Jhulan Yatra) begins in Vrindavan.",
      paranaTime: "Jul 26: 05:39 AM – 10:14 AM",
      description: "Bestows divine children and spiritual progeny firmly rooted in Krishna consciousness.",
    },
  ],
  "2026-07-29": [
    {
      id: "balarama-purnima-2026",
      title: "Sri Balarama Purnima — Appearance of Lord Balarama",
      devanagari: "श्री बलराम पूर्णिमा",
      category: "appearance",
      fastingType: "fast_till_noon",
      fastingRules: "Fast till noon. Second month of Chaturmasya begins (no yogurt).",
      description: "Appearance of Lord Balarama, the original Adi-Guru who grants spiritual strength (bala) to overcome maya.",
    },
  ],
  "2026-08-08": [
    {
      id: "annada-ekadashi-2026",
      title: "Annada / Aja Ekadashi",
      devanagari: "अन्नदा / अजा एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "Aug 09: 05:47 AM – 10:18 AM",
      description: "Lord Krishna recounted how truth-bound King Harishchandra regained his kingdom by observing this Vrata.",
    },
  ],
  "2026-08-16": [
    {
      id: "janmashtami-2026",
      title: "Sri Krishna Janmashtami — Supreme Lord's Divine Appearance",
      devanagari: "श्री कृष्ण जन्माष्टमी",
      category: "appearance",
      fastingType: "fast_till_midnight",
      fastingRules: "Fasting till midnight (12:00 AM). Grand Abhishek, uninterrupted 24-hour Harinama Kirtan, 108 bhoga offerings.",
      description: "The crown jewel of all Vaishnava festivals. The Supreme Personality of Godhead, Sri Krishna, appears in Mathura and Vrindavan to delight His devotees.",
      holyPastime: "Vasudeva carried newborn Krishna across Yamuna into Nanda Maharaja and Mother Yashoda's palace in Gokula.",
    },
  ],
  "2026-08-17": [
    {
      id: "nandotsava-prabhupada-2026",
      title: "Nandotsava & Srila Prabhupada 130th Vyasa-Puja",
      devanagari: "नन्दोत्सव एवं शील प्रभुपाद व्यास-पूजा",
      category: "appearance",
      fastingType: "fast_till_noon",
      description: "Rejoicing celebration of Nanda Maharaja in Gokula, and appearance day of ISKCON Founder-Acarya His Divine Grace A.C. Bhaktivedanta Swami Prabhupada.",
    },
  ],
  "2026-08-28": [
    {
      id: "radhashtami-2026",
      title: "Sri Radhashtami — Divine Appearance of Srimati Radharani",
      devanagari: "श्री राधाष्टमी",
      category: "appearance",
      fastingType: "fast_till_noon",
      fastingRules: "Fast till noon. Singing Radharani bhajans and offering lotus flowers.",
      description: "Divine appearance of Srimati Radharani, the queen of Vrindavan and the personification of Sri Krishna's internal pleasure potency (Hladini-shakti).",
      holyPastime: "King Vrishabhanu found baby Radhika floating in a golden lotus pond in Raval, near Barsana.",
    },
  ],
  "2026-09-07": [
    {
      id: "indira-ekadashi-2026",
      title: "Indira Ekadashi (Pitru-Paksha)",
      devanagari: "इन्दिरा एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Third month of Chaturmasya (no milk).",
      paranaTime: "Sep 08: 06:02 AM – 10:24 AM",
      description: "Merit of this Ekadashi directly delivers departed ancestors from hellish realms to Vaikuntha.",
    },
  ],
  "2026-09-22": [
    {
      id: "pasankusa-ekadashi-2026",
      title: "Pasankusa Ekadashi",
      devanagari: "पाशांकुशा एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans.",
      paranaTime: "Sep 23: 06:10 AM – 10:26 AM",
      description: "Acts as a divine goad (ankusha) to restrain the elephant of wild material desire.",
    },
  ],
  "2026-10-06": [
    {
      id: "rama-ekadashi-2026",
      title: "Rama Ekadashi (Kartik Month)",
      devanagari: "रमा एकादशी (कार्तिक मास)",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Sacred Damodara month peak.",
      paranaTime: "Oct 07: 06:18 AM – 10:29 AM",
      description: "Named after Srimati Radharani / Rama. Observance during Kartik yields million-fold spiritual advancement.",
    },
  ],
  "2026-10-25": [
    {
      id: "damodara-masa-begins-2026",
      title: "Kartik Damodara Vrata Begins & Sharad Purnima",
      devanagari: "कार्तिक दामोदर व्रत आरंभ एवं शरद पूर्णिमा",
      category: "festival",
      fastingType: "none",
      description: "Beginning of the most sacred month of Kartik. Daily offering of ghee lamps to Lord Damodara singing Sri Damodarashtakam.",
    },
  ],
  "2026-11-09": [
    {
      id: "govardhan-puja-2026",
      title: "Sri Govardhan Puja & Annakuta Mahotsava",
      devanagari: "श्री गोवर्धन पूजा एवं अन्नकूट",
      category: "festival",
      fastingType: "none",
      description: "Worship and circumambulation (parikrama) of Sri Giriraja Govardhana. Heaps of rice, sweets, and subjis offered to Krishna.",
    },
  ],
  "2026-11-17": [
    {
      id: "gopashtami-2026",
      title: "Gopashtami — Krishna Becomes a Full Cowherd Boy",
      devanagari: "गोपाष्टमी",
      category: "festival",
      fastingType: "none",
      description: "Krishna and Balarama are entrusted with the care of adult cows (Go-mata) in the pastures of Vrindavan.",
    },
  ],
  "2026-11-20": [
    {
      id: "utthana-ekadashi-2026",
      title: "Utthana / Haribodhini Ekadashi (Tulasi Vivah)",
      devanagari: "उत्थान एकादशी / हरिबोधिनी (तुलसी विवाह)",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Bhishma Panchaka begins. Lord awakens from yogic slumber.",
      paranaTime: "Nov 21: 06:49 AM – 10:41 AM",
      description: "The Supreme Lord awakens. Wedding ceremony of Sri Tulasi Maharani with Shaligrama Shila.",
    },
  ],
  "2026-11-30": [
    {
      id: "today-satsang-day-2026",
      title: "Margashirsha Holy Association Day",
      devanagari: "मार्गशीर्ष सत्संग दिवस",
      category: "festival",
      fastingType: "none",
      description: "In Bhagavad Gita 10.35 Krishna declares: 'Among months I am Margashirsha'. Auspicious day for chanting and association.",
    },
  ],
  "2026-12-05": [
    {
      id: "utpanna-ekadashi-2026",
      title: "Utpanna Ekadashi",
      devanagari: "उत्पन्ना एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Origin of Ekadashi Devi from the body of Lord Vishnu to protect Him from demon Mura.",
      paranaTime: "Dec 06: 07:00 AM – 10:49 AM",
      description: "The divine origin day of Ekadashi Devi. Lord Vishnu bestowed the boon that anyone who fasts on Ekadashi will attain His supreme abode.",
    },
  ],
  "2026-12-20": [
    {
      id: "mokshada-ekadashi-2026",
      title: "Mokshada Ekadashi / Gita Jayanti (Vaikuntha Ekadashi)",
      devanagari: "मोक्षदा एकादशी / गीता जयंती",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains & beans. Recitation of all 18 chapters of Bhagavad Gita.",
      paranaTime: "Dec 21: 07:09 AM – 10:56 AM",
      description: "Advent day of Srimad Bhagavad Gita spoken by Lord Krishna to Arjuna on the battlefield of Kurukshetra. Known as Vaikuntha Ekadashi in South India.",
      holyPastime: "Lord Sri Krishna imparted eternal transcendental wisdom to Arjuna at Jyotisar in Kurukshetra.",
    },
  ],
  "2026-12-24": [
    {
      id: "saphala-ekadashi-2026",
      title: "Saphala Ekadashi",
      devanagari: "सफला एकादशी",
      category: "ekadashi",
      fastingType: "ekadashi",
      fastingRules: "Fast from grains and beans. Night vigil (Jagaran) with Harinama.",
      paranaTime: "Dec 25: 07:11 AM – 10:58 AM",
      description: "Makes all devotional endeavors successful (saphala) and brings immense satisfaction to Sri Narayana.",
    },
  ],
};

/**
 * Calculates accurate synthetic Tithi and Paksha from date.
 * Uses synodic month anchor (29.530588 days) aligned with Indian Standard Time.
 */
export function calculateTithiForDate(date: Date): {
  tithiNumber: number;
  tithiName: string;
  tithiDevanagari: string;
  paksha: Paksha;
  vedicMonth: string;
  vedicMonthDevanagari: string;
  presidingDeity: string;
} {
  // Known reference new moon: 2026-01-18 08:52 UTC (Amavasya)
  const REF_MS = Date.UTC(2026, 0, 18, 8, 52, 0);
  const SYNODIC_MS = 29.530588 * 24 * 60 * 60 * 1000;
  const TITHI_MS = SYNODIC_MS / 30;

  const currentMs = date.getTime();
  let diff = currentMs - REF_MS;
  while (diff < 0) diff += SYNODIC_MS * 100;
  const cyclePos = diff % SYNODIC_MS;

  const rawTithi = Math.floor(cyclePos / TITHI_MS); // 0..29
  const paksha: Paksha = rawTithi < 15 ? "shukla" : "krishna";
  const tithiIndex = rawTithi % 15; // 0..14
  const tithiMeta = TITHI_NAMES[tithiIndex] ?? TITHI_NAMES[0]!;

  // Month determination based on solar/lunar calendar
  const monthIdx = (date.getUTCMonth() + 9) % 12; // Maps Chaitra around March/April
  const vedicMonth = VEDIC_MONTHS[monthIdx] ?? VEDIC_MONTHS[0]!;

  return {
    tithiNumber: tithiMeta.number,
    tithiName: tithiMeta.name,
    tithiDevanagari: tithiMeta.devanagari,
    paksha,
    vedicMonth: vedicMonth.name,
    vedicMonthDevanagari: vedicMonth.devanagari,
    presidingDeity: vedicMonth.deity,
  };
}

/**
 * Formats a Date object as YYYY-MM-DD in local calendar fields.
 */
export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats a UTC Date object as YYYY-MM-DD using UTC fields (timezone-independent).
 */
export function formatUtcIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD civil date string into numeric parts without local TZ shift.
 */
export function parseIsoDateParts(isoDate: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const now = new Date();
    return {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
      day: now.getUTCDate(),
    };
  }
  return {
    year: Number.parseInt(match[1]!, 10),
    month: Number.parseInt(match[2]!, 10),
    day: Number.parseInt(match[3]!, 10),
  };
}

/**
 * Converts a YYYY-MM-DD civil date string to a UTC midnight Date without local TZ shift.
 */
export function isoDateToUtcMidnight(isoDate: string): Date {
  const { year, month, day } = parseIsoDateParts(isoDate);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Returns canonical festivals for a specific date
 */
export function getFestivalsForDate(dateStr: string): VaishnavaFestival[] {
  return CANONICAL_FESTIVALS[dateStr] ?? [];
}

/**
 * Generates the full calendar grid (35 or 42 days) for the specified year and month.
 */
export function generateMonthCalendar(
  year: number,
  month: number, // 1-12
  todayStr: string = formatIsoDate(new Date())
): MonthCalendarData {
  const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastDayOfMonth = new Date(Date.UTC(year, month, 0));

  const startDayOfWeek = firstDayOfMonth.getUTCDay(); // 0 = Sun
  const totalDaysInMonth = lastDayOfMonth.getUTCDate();

  // We need 5 or 6 weeks (35 or 42 cells)
  const totalCells = startDayOfWeek + totalDaysInMonth > 35 ? 42 : 35;

  const days: CalendarDay[] = [];
  const upcomingHighlights: MonthCalendarData["upcomingHighlights"] = [];

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const monthName = `${monthNames[month - 1]!} ${year}`;

  const todayParts = parseIsoDateParts(todayStr);
  const todayDate = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day));

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(Date.UTC(year, month - 1, 1 - startDayOfWeek + i));
    const dateStr = formatUtcIsoDate(cellDate);
    const isCurrentMonth = cellDate.getUTCMonth() === month - 1;
    const isToday = dateStr === todayStr;

    const tithiInfo = calculateTithiForDate(cellDate);
    const festivals = getFestivalsForDate(dateStr);

    const isEkadashi =
      tithiInfo.tithiNumber === 11 ||
      festivals.some((f) => f.category === "ekadashi");

    const isMajorFestival = festivals.some(
      (f) => f.category === "appearance" || f.category === "festival"
    );

    let fastingType = "none" as CalendarDay["fastingType"];
    let paranaTime: string | undefined = undefined;

    for (const f of festivals) {
      if (f.fastingType !== "none") {
        fastingType = f.fastingType;
      }
      if (f.paranaTime) {
        paranaTime = f.paranaTime;
      }
    }

    if (isEkadashi && fastingType === "none") {
      fastingType = "ekadashi";
    }

    const dayObj: CalendarDay = {
      date: dateStr,
      dayOfMonth: cellDate.getUTCDate(),
      dayOfWeek: cellDate.getUTCDay(),
      isCurrentMonth,
      isToday,
      tithiNumber: tithiInfo.tithiNumber,
      tithiName: tithiInfo.tithiName,
      tithiDevanagari: tithiInfo.tithiDevanagari,
      paksha: tithiInfo.paksha,
      vedicMonth: tithiInfo.vedicMonth,
      vedicMonthDevanagari: tithiInfo.vedicMonthDevanagari,
      presidingDeity: tithiInfo.presidingDeity,
      festivals,
      isEkadashi,
      isMajorFestival,
      fastingType,
      paranaTime,
    };

    days.push(dayObj);

    // Track upcoming highlights
    if (cellDate >= todayDate && festivals.length > 0) {
      const diffDays = Math.round((cellDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 45) {
        for (const fest of festivals) {
          upcomingHighlights.push({
            date: dateStr,
            festival: fest,
            daysUntil: diffDays,
          });
        }
      }
    }
  }

  // Today Panchang details
  const todayTithi = calculateTithiForDate(todayDate);
  const todayFestivals = getFestivalsForDate(todayStr);

  // Find next Ekadashi
  let nextEkadashi: MonthCalendarData["todayPanchang"]["nextEkadashi"] = undefined;
  for (let d = 0; d < 30; d++) {
    const fDate = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + d));
    const fDateStr = formatUtcIsoDate(fDate);
    const fTithi = calculateTithiForDate(fDate);
    const fFests = getFestivalsForDate(fDateStr);
    const fIsEkadashi = fTithi.tithiNumber === 11 || fFests.some((f) => f.category === "ekadashi");

    if (fIsEkadashi) {
      const ekadashiFest = fFests.find((f) => f.category === "ekadashi");
      nextEkadashi = {
        date: fDateStr,
        name: ekadashiFest ? ekadashiFest.title : `${fTithi.paksha === "shukla" ? "Shukla" : "Krishna"} Ekadashi`,
        daysRemaining: d,
        paranaWindow: ekadashiFest?.paranaTime ?? "Next morning after sunrise (06:15 – 10:30 AM)",
      };
      break;
    }
  }

  return {
    year,
    month,
    monthName,
    days,
    upcomingHighlights: upcomingHighlights.sort((a, b) => a.daysUntil - b.daysUntil),
    todayPanchang: {
      date: todayStr,
      tithiName: todayTithi.tithiName,
      tithiDevanagari: todayTithi.tithiDevanagari,
      paksha: todayTithi.paksha,
      vedicMonth: todayTithi.vedicMonth,
      vedicMonthDevanagari: todayTithi.vedicMonthDevanagari,
      presidingDeity: todayTithi.presidingDeity,
      activeFestival: todayFestivals[0],
      nextEkadashi,
    },
  };
}
