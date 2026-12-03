# SMARAN Independent Astronomical Engine — Architecture

**Programme Phase:** Days 1–15 (Architecture)

---

## 1. Layered Module Architecture (`src/lib/calendar/`)

SMARAN separates astronomical physics, sidereal conventions, Panchang limbs, and calendar/UI layers with strict one-way dependencies:

```text
  time-scales.ts        (JD, UTC, TT, Delta-T, IANA local-midnight)
        │
        ▼
  nutation.ts           (IAU 1976 obliquity, Delaunay args, IAU 1980 dpsi/deps, GAST)
        │
        ▼
  solar-theory.ts       (Truncated VSOP87D Earth -> apparent Sun lon/lat/R)
  lunar-theory.ts       (Truncated ELP-2000/82 -> apparent Moon lon/lat/dist)
        │
        ▼
  local-sky.ts          (Ecliptic->Equatorial, iterative topocentric sunrise/sunset)
        │
        ▼
  astronomy-adapter.ts  (Stable typed facade + bisection root-finders)
        │
        ├──▶ lahiri-ayanamsa.ts   (Time-dependent IAE Lahiri, sidereal Sun/Moon, Sankranti, Nakshatra)
        │
        ├──▶ panchang-elements.ts (Tithi, Vara, Nakshatra, Yoga, Karana + civil-day transitions)
        │
        └──▶ vedic-months.ts      (Amanta, Purnimanta, Tamil Solar, Adhika & Kshaya Masa)
```

---

## 2. Design Principles

1. **Drop-In Adapter Compatibility:** `astronomy-adapter.ts` preserves the exact exported TypeScript signatures already validated in Phase 1 & Phase 2 (`getSunPosition`, `getMoonPosition`, `getEarthNutation`, `getLocalSunriseSunset`, `searchMoonPhase`, `getAstronomicalTithiAt`, `findTithiBoundaries`, `findEclipticCrossing`).
2. **Zero External Runtime Dependencies:** All coefficient arrays (`VSOP87D`, `ELP-2000/82`, `IAU 1980`) are stored as compact typed `readonly` tuples inside SMARAN's TypeScript modules—no network calls, no binary files, no WASM, and no npm astronomy packages.
3. **Deterministic & Pure Functions:** Every function is stateless and takes explicit `Date` / `GeographicObserver` inputs—never reading `process.env.TZ` or implicit system clocks.
4. **Separation of Concerns:**
   - Ephemeris modules (`time-scales`, `nutation`, `solar-theory`, `lunar-theory`, `local-sky`) know **nothing** about Hindu/Vaishnava calendars.
   - `lahiri-ayanamsa`, `panchang-elements`, and `vedic-months` know **nothing** about festivals, Ekadashi Viddha, Parana, UI components, or Sādhana records.

---

## 3. 90-Day Execution Roadmap

| Days | Milestone | Deliverables |
| :--- | :--- | :--- |
| **1–15** *(Current)* | Specification, IP Provenance & Architecture | 6 planning documents under `docs/astronomy/` + approval gate. |
| **16–35** | Original Solar & Lunar Theories | `time-scales.ts`, `nutation.ts`, `solar-theory.ts`, `lunar-theory.ts` + unit benchmarks. |
| **36–50** | Local Sky, Sunrise/Sunset & Adapter Swap | `local-sky.ts`, internal swap in `astronomy-adapter.ts`, Lahiri verification. |
| **51–65** | Panchang & Vedic Months Verification | Re-verify `panchang-elements.ts` & `vedic-months.ts` with zero external deps. |
| **66–80** | Multi-Reference Astronomical Validation | 2025–2027 multi-city & edge-case test suite vs. USNO, JPL, Timeanddate, DrikPanchang. |
| **81–90** | Removal, Regression & Readiness | Uninstall `astronomy-engine`, update `THIRD_PARTY_LICENSES.md`, full `vitest` / `tsc` / `next build`. |
