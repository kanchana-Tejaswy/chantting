# SMARAN — Festival Catalog & Presentation Contract (Gate 5)

**Programme Phase:** Gate 5 — Festival Catalog & Observance Integration  
**Modules:** [festival-catalog.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/festival-catalog.ts), [festival-observance-resolver.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/festival-observance-resolver.ts)

---

## 1. Rule-Based Festival Architecture (Zero Hardcoded Dates)

All festivals are computed dynamically from `smaran-astronomy` (`computeLocalPanchangDay`, `computeVedicMonths`, `getTithiAt`, `getNakshatraAt`) and `evaluateEkadashiObservance`:

| Festival | Amanta Month | Paksha / Tithi | Timing Window | Applicable Traditions | Primary Provenance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sri Rama Navami** | Chaitra (`0`) | Shukla 9 | `madhyahna_midday` | All 5 | *Hari-bhakti-vilasa* / *Dharma Sindhu* |
| **Sri Nrisimha Chaturdashi** | Vaishakha (`1`) | Shukla 14 | `sayahna_pradosha_sunset` | All 5 | *Hari-bhakti-vilasa* / *Narasimha Purana* |
| **Sri Jagannatha Ratha Yatra** | Ashadha (`3`) | Shukla 2 | `udaya_sunrise` | All 5 | *Skanda Purana* / Puri tradition |
| **Sri Krishna Janmashtami** | Shravana (`4`, Purnimanta Bhadrapada) | Krishna 8 | `nishitha_midnight` | All 5 | *Hari-bhakti-vilasa* Vilasa 15 / *Dharma Sindhu* |
| **Srimati Radhashtami** | Bhadrapada (`5`) | Shukla 8 | `madhyahna_midday` | Vaishnava + Generic | *Hari-bhakti-vilasa* / Gaudiya calendar |
| **Deepavali (Diwali)** | Ashvina (`6`, Purnimanta Kartika) | Krishna 15 | `sayahna_pradosha_sunset` | All 5 | *Dharma Sindhu* / *Nirnaya Sindhu* |
| **Govardhan Puja** | Kartika (`7`) | Shukla 1 | `udaya_sunrise` | All 5 | *Garga Samhita* / *Hari-bhakti-vilasa* |
| **Sri Gaura Purnima** | Phalguna (`11`) | Shukla 15 | `sayahna_pradosha_sunset` | Vaishnava only | *Chaitanya Charitamrita* / Gaudiya Panchang |
| **Holi** | Phalguna (`11`) | Shukla 15 | `udaya_sunrise` | All 5 | *Dharma Sindhu* / Braj tradition |
| **24 + 2 Ekadashis** | Dynamic (`0..11` + Adhika) | Shukla/Krishna 11 | `ekadashi_engine` | Delegated | *Hari-bhakti-vilasa* / *Dharma Sindhu* |

---

## 2. Documented Disagreements & Unresolved Cases
1. **Janmashtami *Saptami-viddha* vs. *Rohini-samyukta*:** Vaishnava traditions reject Saptami-viddha at sunrise and observe Krishna Ashtami / Rohini on the following day, whereas Smarta calendars observe Nishitha Ashtami even with Saptami-viddha. Tamil *Gokulashtami* may also anchor to Simha-masa Rohini.
2. **Diwali (South vs. North India):** Tamil Nadu / South India observes *Naraka Chaturdashi* (Krishna 14 sunrise), while North/West India observes *Lakshmi Puja* on Pradosha Amavasya (Krishna 15 sunset).
3. **Rama Navami & Nrisimha Chaturdashi *Viddha* Splits:** Vaishnava sunrise-purity checks vs. Smarta *Madhyahna* / *Sayahna* prevalence can differ by 1 civil day when the previous Tithi touches sunrise.
4. **Adhika Masa Isolation:** Non-Adhika festivals require `requiresAdhikaMasa === false`, ensuring festivals do not falsely trigger during Purushottama Masa (`2026-05-17..06-15`), while `Padmini` and `Parama` Ekadashis trigger only when `isAdhika === true`.

---

## 3. Presentation Contract (`CalendarDay` Compatibility)
`mapResolvedDayToCalendarDay(bundle, flags)` produces an exact [CalendarDay](file:///d:/chantting%20app/chantting/src/lib/calendar/types.ts) object without altering any UI component or production `/api/calendar`:
- Astronomical fields (`tithiNumber`, `tithiName`, `paksha`, `vedicMonth`) come from `panchangDay` + `vedicMonths` (governed by `regionalCalendarSystem`).
- Religious observance fields (`festivals`, `isEkadashi`, `isMajorFestival`, `fastingType`, `paranaTime`) come from `matchedFestivals` + `ekadashiDecision` (governed by `religiousTradition`, with `generic_panchang` never emitting fasting instructions).
