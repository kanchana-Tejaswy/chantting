# SMARAN Independent Astronomical Engine — Validation Plan

**Programme Phase:** Days 1–15 (Validation Plan)

---

## 1. Independent Reference Sources

| Quantity | Primary Reference Source | Secondary Cross-Check |
| :--- | :--- | :--- |
| **Solar & Lunar Ecliptic Longitudes** | NASA / JPL Horizons Ephemeris (DE440/DE441) | USNO Astronomical Almanac / MICA |
| **New Moon, Full Moon & Equinoxes** | U.S. Naval Observatory (USNO) Phases of the Moon | Timeanddate.com |
| **Local Sunrise & Sunset** | Timeanddate.com (upper-limb, standard refraction) | sunrisesunsettime.org / DrikPanchang |
| **Tithi, Nakshatra, Yoga, Karana & Sankranti** | DrikPanchang (Chitra Paksha / Lahiri) | Rashtriya Panchang (PAC Kolkata) |

---

## 2. Required Geographic & Temporal Test Matrix

### 2.1 Geographic Observers
- **Hyderabad, India:** `17.3850° N, 78.4867° E`, `Asia/Kolkata` (UTC+05:30)
- **Chennai, India:** `13.0827° N, 80.2707° E`, `Asia/Kolkata` (UTC+05:30)
- **Vrindavan, India:** `27.5806° N, 77.7006° E`, `Asia/Kolkata` (UTC+05:30)
- **New York, USA:** `40.7128° N, -74.0060° W`, `America/New_York` (UTC-05:00 EST / UTC-04:00 EDT)
- **London, UK (recommended Day 66–80 addition):** `51.5074° N, -0.1278° W`, `Europe/London` (UTC+00:00 / BST)

### 2.2 Temporal & Astronomical Boundary Cases
1. **Solstices & Equinoxes:** 2025, 2026, 2027 March/September Equinoxes & June/December Solstices.
2. **New Moon & Full Moon:** 6+ lunations across 2025–2027 (including `2026-01-18` New Moon, `2026-03-03` Full Moon).
3. **Sunrise & Sunset:** Winter (`Jan 15`), Summer (`Jun 21`), and DST transitions (`Mar 08`, `Nov 01` in New York).
4. **Solar Sidereal Ingress (Sankranti):** Makara (`270°`), Mesha (`0°`), Mithuna (`60°`), and Tula (`180°`) across 2025–2027.
5. **Tithi & Nakshatra Transitions:** Short Tithis (~19.5h) vs. long Tithis (~26.5h), midnight crossings (`Sep 4–5` IST vs `Sep 3–4` EDT), and Rohini Nakshatra.
6. **Vedic Month Edge Cases:** 2026 **Adhika Jyeshtha** (`May 16 – Jun 15`), Amanta vs. Purnimanta Krishna Paksha divergence, and Tamil Solar Sankranti sunset boundary.

---

## 3. Acceptance Gate Before Removing `astronomy-engine`

The clean-room TypeScript engine will only replace `astronomy-engine` when **all** of the following pass:
1. All existing 21+ calendar tests pass with identical or tighter tolerances (`< 1.5 min` Tithi/Nakshatra/Sankranti/Moon phases, `< 2.5 min` Sunrise/Sunset).
2. Differential comparison against `astronomy-engine` across 365 days of 2026 shows:
   - `max(|Δλ_Sun|) ≤ 2.5"`
   - `max(|Δλ_Moon|) ≤ 20"`
   - `max(|Δsunrise|) ≤ 60 s`
3. `npm run typecheck` (`tsc --noEmit`) and `npm run build` pass with zero errors.
4. `package.json` and `package-lock.json` contain zero third-party astronomical dependencies.
