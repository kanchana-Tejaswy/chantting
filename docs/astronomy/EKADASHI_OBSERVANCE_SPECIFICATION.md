# SMARAN — Ekadashi & Parana Observance Specification (Gate 2)

**Programme Phase:** Gate 2 — Regional Calendar & Observance Validation  
**Status:** Specification Only — **Not** implemented in production Calendar logic.  
**Typed Boundary:** [observance-interface.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/observance-interface.ts)

---

## 1. Core Astronomical Inputs (Already Implemented in `smaran-astronomy`)
- **Local Sunrise (`sunriseUtc`):** Upper solar limb crossing geometric horizon (`34'` refraction + `16'` semidiameter) at user's `latitude`, `longitude`, `elevationMeters`, and `timezone`.
- **Arunodaya (`arunodayaUtc`):** `sunriseUtc - 96 minutes` (`4 ghatikas` = `2 muhurtas`).
- **Tithi Boundaries (`tithisInCivilDay`):** Exact 45-step bisected `startUtc` and `endUtc` for each `12°` Moon–Sun elongation segment.

---

## 2. Dashami Contamination (*Viddha*) & Vaishnava vs. Smarta Differences

| Rule Aspect | Gaudiya Vaishnava / ISKCON | Smarta (*Dharma Sindhu* / *Nirnaya Sindhu*) |
| :--- | :--- | :--- |
| **Primary Provenance** | *Hari-bhakti-vilasa* (Vilasas 12–13) | *Nirnaya Sindhu*, *Dharma Sindhu* |
| **Purity Threshold** | **Shuddha Ekadashi** at *Arunodaya* (`sunrise - 96 min`). | **Udaya Tithi** at local sunrise (some *Smarta* branches use *Panchami/Ekadashi* sunrise rule). |
| **Dashami Contamination (*Viddha*)** | If Dashami (`tithi 10 / 25`) is active at *Arunodaya* (even 1 second before sunrise within the 96-min window), Ekadashi is **Dashami-viddha** and fasting moves to the **next day (Dvadashi)** (*Atirikta / Mahadvadashi*). | If Ekadashi (`tithi 11 / 26`) is present at local sunrise, Smarta generally observes Ekadashi on that day even if Dashami touched Arunodaya. |
| **Resulting Disagreement** | When Dashami ends between `sunrise - 96 min` and `sunrise`, **Smarta observes Day 1** and **Vaishnava observes Day 2**. | Same physical sky, different sectarian rule — must NEVER be collapsed into one forced date. |

---

## 3. Mahadvadashi Cases (8 Classical Types)
When Dashami-viddha or multi-tithi overlaps occur, *Hari-bhakti-vilasa* defines 8 *Mahadvadashi* cases where fasting shifts to Dvadashi:
1. **Unmilani:** Ekadashi extends past sunrise on Day 1 and Dvadashi begins after sunrise on Day 2 (or Ekadashi spans two sunrises).
2. **Vanjuli:** Dvadashi spans two sunrises.
3. **Trisprisha:** Ekadashi, Dvadashi, and Trayodashi all touch a single civil sunrise-to-sunrise day.
4. **Paksha-vardhini:** Purnima or Amavasya spans two sunrises; the preceding Dvadashi becomes Mahadvadashi.
5. **Jaya / Vijaya / Jayanti / Papankusha:** Specific Nakshatra conjunctions (*Punarvasu*, *Shravana*, *Rohini*, *Pushya*) occurring on Shukla Dvadashi.

*Note:* Automated classification of all 8 Mahadvadashi Nakshatra/Tithi combinations requires an independent verification pass against GBC / *Hari-bhakti-vilasa* reference tables before production implementation.

---

## 4. Parana Eligibility & Parana Windows
1. **Eligibility:** Parana (breaking the Ekadashi fast) occurs on the morning **after** the fast (Dvadashi, or Trayodashi in rare *Trisprisha* cases).
2. **Standard Parana Window:**
   - **Start:** `max(dvadashiSunriseUtc, hariVasaraEndUtc)` where *Hari-vasara* is the **first 1/4 (quarter)** of the Dvadashi Tithi duration (`dvadashiStartUtc + 0.25 * (dvadashiEndUtc - dvadashiStartUtc)`).
   - **End:** `min(dvadashiEndUtc, dvadashiSunriseUtc + 1/3 * daytimeDuration)` (traditional *Pratah* / first third of daylight, or full Dvadashi end if earlier).
3. **Edge Cases:** If Dvadashi ends **before** sunrise, Parana is observed within the early morning window (*Gauna Parana*) per tradition-specific guidance.

---

## 5. Regional & Timezone Sensitivity
- **Longitude & DST Effects:** Because *Arunodaya* and *Sunrise* depend on exact observer coordinates and timezone, an Ekadashi boundary occurring at `05:10 IST` vs `05:40 IST` can place **Mumbai** (`~06:00–07:15 IST` sunrise) and **Varanasi** (`~05:15–06:45 IST` sunrise) on different dates, and **New York** (`America/New_York`, EST/EDT) routinely differs from India by 1 calendar day.
---

## 6. Gate 4 Audit of the Five Priority Mahadvadashis

| Mahadvadashi | Astronomical Condition | Primary Sources | Gaudiya Vaishnava / ISKCON | General Vaishnava | Smarta | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Paksha-vardhini** | Purnima (`15`) or Amavasya (`30`) of the current fortnight spans **two consecutive sunrises** | *Hari-bhakti-vilasa* (Vilasa 12), *Brahma-vaivarta Purana*, Gaurabda | Shifts fast from Ekadashi to preceding Dvadashi | Same shift to Dvadashi in *Hari-bhakti-vilasa*-aligned calendars | Observes Udaya Ekadashi (no shift) | **Implemented** (verified Tithi rule) |
| **Jaya** | Shukla Dvadashi + **Punarvasu** Nakshatra | *Hari-bhakti-vilasa*, *Padma Purana* | Shifts to Dvadashi per Gaurabda *Panchang* | Varies on sunrise vs. overlap & Ekadashi vs. Dvadashi | Does not shift Ekadashi | **Detected & Flagged** (`nakshatra_mahadvadashi_tradition_review`) |
| **Vijaya** | Shukla Dvadashi + **Shravana** Nakshatra | *Hari-bhakti-vilasa*, *Padma Purana* | Shifts to Dvadashi per Gaurabda *Panchang* | Varies on sunrise vs. full-day overlap | Does not shift Ekadashi | **Detected & Flagged** (`nakshatra_mahadvadashi_tradition_review`) |
| **Jayanti** | Shukla Dvadashi + **Rohini** Nakshatra | *Hari-bhakti-vilasa*, *Padma Purana* | Shifts to Dvadashi per Gaurabda *Panchang* | Varies on sunrise vs. full-day overlap | Does not shift Ekadashi | **Detected & Flagged** (`nakshatra_mahadvadashi_tradition_review`) |
| **Papankusha / Papanashini** | Shukla Dvadashi + **Pushya** Nakshatra | *Hari-bhakti-vilasa*, *Padma Purana* | Shifts to Dvadashi per Gaurabda *Panchang* | Varies on sunrise vs. full-day overlap | Does not shift Ekadashi | **Detected & Flagged** (`nakshatra_mahadvadashi_tradition_review`) |

