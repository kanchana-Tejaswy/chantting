# SMARAN — Regional Calendar & Observance Validation (Gate 2)

**Programme Phase:** Gate 2 — Regional Calendar & Observance Validation  
**Scope:** Amanta (Telangana/AP), Purnimanta (North India), Tamil Solar, 30-case 2025–2027 Reference Matrix, and Cache Hardening.

---

## 1. Regional Calendar Systems Validated

| System | Common Regions | Month Boundary | Krishna Paksha Naming | Adhika & Kshaya Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Amanta** (`"amanta"`) | Telangana, Andhra Pradesh, Maharashtra, Karnataka | New Moon → New Moon (`prevNewMoonUtc`..`nextNewMoonUtc`) | Same month name as preceding Shukla Paksha | Adhika (`0` Sankrantis) takes upcoming Rashi's month name; Kshaya (`2` Sankrantis) flagged via `isKshaya` + `kshayaSkippedMonth`. |
| **Purnimanta** (`"purnimanta"`) | North India (Vrindavan, Varanasi, Delhi) | Full Moon → Full Moon | Belongs to the **next** lunar month (`(amantaIndex + 1) % 12`) except during Adhika Masa | Both Shukla and Krishna of an Adhika Masa remain `Adhika` (Purushottama) in SMARAN's bracketing. |
| **Tamil Solar** (`"tamil_solar"`) | Tamil Nadu (Chennai) | Sidereal solar Rashi ingress (`30°` increments: *Chithirai* .. *Panguni*) | Independent of lunar Paksha | Solar month changes at Sankranti (evaluated at Sunset in `vedic-months.ts`). |

### Independence of Location and Tradition
- SMARAN **never** infers `regionalCalendarSystem` or `religiousTradition` from `observer` coordinates or timezone.
- Example: A user in Hyderabad (`17.385° N, 78.487° E`) may select `purnimanta` + `gaudiya_vaishnava`, while a user in Vrindavan (`27.565° N, 77.659° E`) may select `amanta` + `smarta`.

---

## 2. Documented Regional & Reference Disagreements
1. **Tamil Solar Sankranti Cutoff:** `vedic-months.ts` evaluates `solarRashi` at local Sunset (`sky.sunset ?? anchorInstantUtc`). Traditional *Vakya* / *Drik* Tamil almanacs vary between Sunset (*Aparahna*), Midnight (*Nisitha*), and Sunrise (*Udaya*) cutoffs when a Sankranti occurs between sunset and sunrise (e.g., `2026-04-14` Mesha Sankranti at `09:39 IST` agrees across all cutoffs, whereas an evening Sankranti differs by 1 civil day across almanacs).
2. **Purnimanta Adhika Bracketing:** Some North Indian regional Panchangs split Adhika Masa across Shukla-to-Shukla (`Shukla Adhika` + `Krishna Adhika`), while others bracket Shukla-to-Krishna (`vedic-months.ts` uses Shukla-to-Krishna).
3. **Ekadashi Viddha Splits:** When Dashami ends within `96 min` before local sunrise, Smarta *Udaya Tithi* and Gaudiya Vaishnava *Arunodaya Shuddha* intentionally differ by 1 civil day (documented in [EKADASHI_OBSERVANCE_SPECIFICATION.md](file:///d:/chantting%20app/chantting/docs/astronomy/EKADASHI_OBSERVANCE_SPECIFICATION.md)).
4. **Legacy Synthetic Calendar vs. SMARAN Astronomical Engine:** Legacy [vaishnava-calendar.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/vaishnava-calendar.ts) uses a fixed mean synodic period (`29.530588 d`) and Gregorian-offset month mapping, producing `1–2` Tithi drift and inaccurate month transitions compared to SMARAN's true-ephemeris `SmaranCalendarAdapter`.

---

## 3. 30-Case 2025–2027 Reference Matrix
Executed in [gate2-regional-and-matrix.test.ts](file:///d:/chantting%20app/chantting/tests/calendar/gate2-regional-and-matrix.test.ts) across **5 cities** (Hyderabad, Chennai, Vrindavan, Mumbai, Varanasi) × **6 canonical 2025–2027 astronomical/calendar cases** (**30 matrix cases**) plus `1983-01-25` Kshaya Masa:
- `2025-03-14`: Phalguna Purnima (Amanta Phalguna / Purnimanta Phalguna Shukla 15 / Meena-Panguni transition)
- `2025-10-21`: Ashvina Amavasya (Amanta Ashvina / Purnimanta Kartika Krishna 15)
- `2026-01-14`: Makar Sankranti (`270°` sidereal Sun ingress, Tamil *Thai* transition, Shat-tila Ekadashi window)
- `2026-03-03`: Gaura Purnima / Phalguna Shukla 15 (checked for *Arunodaya* vs *Udaya* Tithi & Sunrise differences across longitudes)
- `2026-05-25`: Adhika Jyeshtha Shukla (`isAdhika: true`, Purushottama Masa across all 5 cities)
- `2027-01-14`: Makar Sankranti 2027 & Pausha Shukla/Krishna verification across all 5 cities

---

## 4. Cache Hardening Findings (Phase 5)
- **Key Isolation:** `buildAstronomicalMonthCacheKey` includes `year-month`, `latitude.toFixed(6)`, `longitude.toFixed(6)`, `elevationMeters`, `timezone`, and `regionalCalendarSystem`. `religiousTradition` is never part of the cache key.
- **Eviction & Memory:** Bounded `Map` (`MAX_CACHE_ENTRIES = 64`) evicts the oldest entry on overflow. Each month entry holds `35–42` `CalendarDay` + `astroOnly` payloads (~`25–40 KB` per month, `< 3 MB` total at cap).
- **Concurrency:** `computeOrGetCachedAstroMonth` executes pure synchronous ephemeris math per cache miss; concurrent `Promise.all` calls in Node.js produce deterministic results without shared-state corruption.
- **Cold Performance & Persistent Cache Path:** Cold month compute is `~5.9–12.6 s` under heavy parallel suite load vs `0.10–0.16 ms` warm. For serverless production cutover, no new infrastructure dependency is added today; future persistent caching can use a Supabase `panchang_month_cache` table or Next.js `unstable_cache` keyed by `buildAstronomicalMonthCacheKey`.
