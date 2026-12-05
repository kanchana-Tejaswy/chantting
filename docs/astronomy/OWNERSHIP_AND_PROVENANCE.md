# SMARAN Independent Astronomical Engine — Ownership & Provenance

**Programme Phase:** Days 81–90 (Final Engine Hardening)  
**Scope:** `src/lib/smaran-astronomy/` and `tests/smaran-astronomy/`

---

## 1. Original SMARAN Implementation Modules

All TypeScript modules listed below were authored originally for SMARAN from published mathematical equations without copying, forking, or translating external astronomical software:

- [time-scales.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/time-scales.ts) — Gregorian/JD conversions, `UTC ↔ TT`, NASA piecewise $\Delta T$ model (`1900–2100`), uncertainty classification.
- [nutation.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/nutation.ts) — IAU 1976 mean obliquity, Delaunay arguments, 63-term IAU 1980 nutation ($\Delta\psi, \Delta\varepsilon$), GMST/GAST.
- [solar-theory.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/solar-theory.ts) — Truncated VSOP87D heliocentric Earth series, geocentric apparent solar longitude/latitude/distance (light-time, aberration, precession, nutation).
- [lunar-theory.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/lunar-theory.ts) — Truncated ELP-2000/82 lunar longitude/latitude/distance series, apparent geocentric frame.
- [local-sky.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/local-sky.ts) — Geodetic observer validation, IANA local-midnight resolution, ecliptic-to-equatorial transform, iterative topocentric sunrise/sunset with polar guards.
- [lahiri-ayanamsa.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/lahiri-ayanamsa.ts) — Time-dependent IAE / CRC 1955 Chitra Paksha Lahiri Ayanamsa, sidereal Sun/Moon longitudes.
- [panchang-elements.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/panchang-elements.ts) — 45-step monotonic bisection solver, Tithi, Nakshatra, Yoga, Karana, Vara.
- [local-panchang-day.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/local-panchang-day.ts) — Sunrise-anchored daily Panchang and civil-day boundary transitions.
- [vedic-months.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/vedic-months.ts) — Amanta, Purnimanta, Tamil Solar Rashi, Adhika Masa, and Kshaya Masa detection.
- [calendar-adapter-contract.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/calendar-adapter-contract.ts) — Unintegrated production integration contract.

---

## 2. Independent Implementation Methodology & Source Provenance

1. **Clean-Room Derivation:** All code was written in TypeScript directly from documented equations in [ASTRONOMICAL_SPECIFICATION.md](file:///d:/chantting%20app/chantting/docs/astronomy/ASTRONOMICAL_SPECIFICATION.md) and [CALCULATION_CONVENTIONS.md](file:///d:/chantting%20app/chantting/docs/astronomy/CALCULATION_CONVENTIONS.md).
2. **No External Source Reuse:** No source code, coefficient tables, or implementation patterns were copied from `astronomy-engine` (Don Cross), Swiss Ephemeris (GPL), or commercial book code listings.
3. **Explicit Statement on Scientific Facts & Legal Certainty:** Mathematical equations, physical laws, celestial mechanics models, and astronomical constants are scientific facts not subject to exclusive copyright ownership, and SMARAN makes **no claim of exclusive ownership over mathematical methods or scientific equations** and **no claim of formal legal certainty**. SMARAN claims authorship only over its original TypeScript source code, structure, and documentation.

---

## 3. Mathematical References & Legal Status

| Reference / Standard | Author / Institution | Legal / License Status | Usage in SMARAN |
| :--- | :--- | :--- | :--- |
| **USNO Circular 179** | G. H. Kaplan, U.S. Naval Observatory (2005) | Public Domain (U.S. Gov work, 17 U.S.C. § 105) | Time scales, reference frames, GMST/GAST |
| **Explanatory Supplement to the Astronomical Almanac** | USNO & HM Nautical Almanac Office | Published scientific standards (factual equations) | Aberration, light-time, coordinate transforms |
| **NASA/TP-2006-214141** ($\Delta T$ Polynomials) | F. Espenak & J. Meeus, NASA GSFC (2006) | Public Domain (U.S. Gov work, 17 U.S.C. § 105) | Piecewise $\Delta T = \text{TT} - \text{UT1}$ (`1900–2100`) |
| **NOAA Solar & Refraction Formulation** | NOAA / A. D. Taylor (*NOAA TM ERL ARL-94*) | Public Domain (U.S. Gov work, 17 U.S.C. § 105) | Sunrise/sunset zenith `90°50'` (`34'` refraction + `16'` semidiameter) |
| **IAU 1976 Precession & IAU 1980 Nutation** | Lieske et al. (1977); Wahr (1981) | Open peer-reviewed IAU standard | Obliquity, precession, $\Delta\psi$, $\Delta\varepsilon$ |
| **VSOP87D** | P. Bretagnon & G. Francou, IMCCE (1988) | Open scientific theory & IMCCE/CDS series | Truncated Earth heliocentric series |
| **ELP-2000/82** | M. Chapront-Touzé & J. Chapront (1983) | Open peer-reviewed scientific theory (*A&A* 124) | Truncated lunar periodic series |
| **IAE / 1955 CRC Lahiri Ayanamsa** | Positional Astronomy Centre, Govt. of India | Official public standard | Chitra Paksha (`23°51'25.5324"` at J2000.0) |
| **Surya Siddhanta / Classical Vedic Texts** | Traditional heritage | Public Domain | Tithi, Nakshatra, Yoga, Karana, Vara, Masa rules |

---

## 4. Third-Party Dependencies & Retained Licence Obligations

- **`src/lib/smaran-astronomy/` Runtime Dependencies:** **Zero** third-party npm packages (`0` external astronomy dependencies).
- **Retained Legacy Dependency in `package.json`:** `astronomy-engine` (`2.1.19`, **MIT License**, Copyright (c) 2019–2023 Don Cross) remains installed in [package.json](file:///d:/chantting%20app/chantting/package.json) **solely** for the legacy production [astronomy-adapter.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/astronomy-adapter.ts) until production cutover is approved. Its MIT copyright and permission notice obligations continue to apply while it remains in `package.json`.
- **Application Framework / Tooling Dependencies:** Next.js, React, Radix UI, Supabase, Tailwind CSS, Zod, Vitest, TypeScript, and Lucide remain under their existing open-source licenses in `package.json` and are unrelated to astronomical computation.

---

## 5. Test Fixtures & Reference-Data Attribution

- **NASA/JPL Horizons DE441** ([jpl-horizons-fixtures.ts](file:///d:/chantting%20app/chantting/tests/smaran-astronomy/fixtures/jpl-horizons-fixtures.ts)): 45 apparent ecliptic coordinates (`1900–2100`), U.S. Government / JPL public-access ephemeris service.
- **USNO Astronomical Applications API** ([usno-sunrise-fixtures.ts](file:///d:/chantting%20app/chantting/tests/smaran-astronomy/fixtures/usno-sunrise-fixtures.ts), [usno-2025-2027-fixtures.ts](file:///d:/chantting%20app/chantting/tests/smaran-astronomy/fixtures/usno-2025-2027-fixtures.ts)): 74 Moon phases and 35 Sunrise/Sunset pairs, Public Domain U.S. Navy / USNO data.
- **DrikPanchang Published Timings** (`panchang-validation.test.ts`): 6 discrete 2026 spot-check timestamps used purely as factual astronomical cross-checks.
