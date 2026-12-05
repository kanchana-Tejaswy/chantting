# SMARAN Independent Astronomical & Panchang Engine — Validation Report

**Programme Phase:** Days 66–80 (Independent Panchang Validation & Accuracy Hardening)  
**Engine Modules Audited:** `src/lib/smaran-astronomy/{time-scales,nutation,solar-theory,lunar-theory,local-sky,lahiri-ayanamsa,panchang-elements,local-panchang-day,vedic-months}.ts`

---

## 1. Reference Datasets & Provenance

| Dataset | Source & Endpoint / Citation | Convention & Time Scale | Sample Count |
| :--- | :--- | :--- | :--- |
| **NASA/JPL Horizons DE441** | `https://ssd.jpl.nasa.gov/api/horizons.api` (`CENTER='500@399'`, `QUANTITIES='31'`, `APPARENT='AIRLESS'`) | Apparent IAU76/80 true-of-date ecliptic; `UT1` (<1962) / `UTC` (≥1962, frozen 37s leap-sec after 2027) | **45** instants (1900–2100) |
| **USNO Moon Phases** | `https://aa.usno.navy.mil/api/moon/phases/year` | Geocentric New Moon / Full Moon (`UTC`, rounded to nearest minute) | **74** phases (2025–2027) |
| **USNO Sunrise & Sunset** | `https://aa.usno.navy.mil/api/rstt/oneday` | Upper solar limb, `34'` refraction + `16'` semidiameter (`-50'` center), local civil time (min-rounded) | **35** pairs (7 cities × 5 dates) |
| **IAE / CRC Lahiri** | Indian Astronomical Ephemeris (`23°51'25.5324"` J2000.0) & 1955 CRC (`23°15'00"` 1956-03-21) | Chitra Paksha (Spica = $180^\circ$), IAU 1976 precession + IAU 1980 $\Delta\psi$ | **6** epochs (1900–2100) |
| **DrikPanchang** | Published Lahiri Panchang timings (IST) | Geocentric Tithi/Nakshatra/Sankranti, true-equinox Chitra Paksha (min-rounded) | **6** critical 2026 transitions |
| **Historical Kshaya Masa** | 1982–1983 Dundubhi Samvatsara | Pausha–Magha Kshaya (`1983-01-14..02-13`, 2 Sankrantis in 1 synodic month) | **1** historical case |

---

## 2. Mathematical & Reference-Frame Conventions

1. **Time Scales:** $\text{UTC} \to \text{JD}_{\text{UTC}} \to \text{JD}_{\text{TT}} = \text{JD}_{\text{UTC}} + \Delta T / 86400$ using NASA/TP-2006-214141 piecewise $\Delta T$ polynomials (`1900–2100`), with explicit `deltaTStatus` and `deltaTUncertaintySeconds`.
2. **Coordinate Frame:** All tropical solar/lunar longitudes use `apparent_ecliptic_true_equinox_of_date` (VSOP87D + ELP-2000/82 + 63-term IAU 1980 nutation $\Delta\psi$).
3. **Lahiri Ayanamsa:** Apparent J2000.0 (`85885.5324"`) minus $\Delta\psi(\text{J2000.0})$ for the mean J2000.0 baseline, evolved with IAU 1976 precession + $\Delta\psi(t)$.
4. **Local Sky:** Iterative topocentric sunrise/sunset anchored at `00:00:00` local civil midnight in the caller's IANA timezone, with polar day / polar night / no-crossing guards.
5. **Root Finding:** 45-step monotonic bisection (`1800 s / 2^45 ≈ 5.1×10⁻¹¹ s`, angular residual `< 10⁻⁷ deg` across $0^\circ/360^\circ$ wraparound).

---

## 3. Accuracy Results Across All Elements

| Element / Quantity | Reference | Mean Error | Max Error | Worst-Case | Acceptance Threshold | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Solar Longitude (TT-matched, 1900–2100)** | JPL DE441 (45 pts) | `0.141"` | `0.336"` | `2085-03-20T05:00Z` | `≤ 2.0"` | **PASS** |
| **Solar Longitude (UT, 1900–2050)** | JPL DE441 (33 pts) | `0.370"` | `1.242"` | `2050-05-11T09:15Z` | `≤ 2.0"` | **PASS** |
| **Lunar Longitude (TT-matched, 1900–2100)** | JPL DE441 (45 pts) | `1.942"` | `6.323"` | `1925-03-21T03:00Z` | `≤ 15.0"` | **PASS** |
| **Lunar Longitude (UT, 1900–2050)** | JPL DE441 (33 pts) | `3.671"` | `13.889"` | `2050-05-11T09:15Z` | `≤ 15.0"` | **PASS** |
| **Lunar Latitude (TT-matched, 1900–2100)** | JPL DE441 (45 pts) | `0.750"` | `2.021"` | `2099-12-31T23:59Z` | `≤ 15.0"` | **PASS** |
| **New & Full Moon (2025–2027)** | USNO (74 phases) | `14.3 s` | `38.1 s` | `2026-11-24T14:53Z` | `≤ 90 s` | **PASS** |
| **Sunrise (7 cities × 5 dates)** | USNO (35 pts) | `14.6 s` | `29.5 s` | `Vrindavan 2026-03-20` | `≤ 90 s` | **PASS** |
| **Sunset (7 cities × 5 dates)** | USNO (35 pts) | `17.0 s` | `30.9 s` | `Chennai 2026-09-23` | `≤ 90 s` | **PASS** |
| **Lahiri Ayanamsa (J2000.0 / 1956)** | IAE / CRC 1955 | — | `0.0001"` / `2.10"` | `1956-03-21` | `≤ 5.0"` | **PASS** |
| **Tithi Boundaries (Shukla 11, Krishna 8)** | DrikPanchang (4 instants) | `0.85 min` | `1.01 min` | `2026-09-05 00:13 IST` | `≤ 2.0 min` | **PASS** |
| **Nakshatra Boundaries (Rohini)** | DrikPanchang (2 instants) | `0.84 min` | `0.91 min` | `2026-09-04 00:29 IST` | `≤ 2.0 min` | **PASS** |
| **Solar Sankranti (Makara, Mesha)** | DrikPanchang (2 instants) | `< 1.0 min` | `< 1.5 min` | `2026-04-14 09:39 IST` | `≤ 2.0 min` | **PASS** |

---

## 4. Regional Coverage & Edge Cases Verified
- **7 Cities Tested Across 36 Dates (2025–2027 = 252 Daily Panchangs):** Hyderabad, Chennai, Vrindavan, Mumbai, Varanasi (`Asia/Kolkata`), New York (`America/New_York` EST/EDT DST), London (`Europe/London` GMT/BST DST).
- **Numerical & Edge Cases:** $0^\circ/360^\circ$ wraparound (`< 10⁻⁷ deg` residual on New Moon, Ashwini, Vishkambha), Polar Day/Night fallback (Tromsø `69.65° N`, Svalbard `78.22° N`), leap years (`2000`, `2024`, non-leap `2100`), invalid coordinates/timezone `RangeError` guards, Adhika Jyeshtha (`2026-05-25`), Amanta vs. Purnimanta (`2026-09-04`), and historical Kshaya Masa (`1983-01-25`).

---

## 5. Known Limitations, Unsupported Ranges & Remaining Risks
1. **Far-Future $\Delta T$ Uncertainty (2051–2100):** NASA/TP-2006-214141 extrapolates $\Delta T \approx 204\text{ s}$ by 2100 vs. JPL's frozen `69.184 s` leap-second convention, producing up to `5.87"` (Sun) / `88.64"` (Moon) UT-referenced divergence by 2100 (`~1–2 min` on Tithis).
2. **Unsupported Date Ranges:** Outside `1900–2100 CE`, `computeDeltaTSeconds` falls back to a long-term parabola (`uncertaintySeconds = 300`) and `withinSupportedRange` is `false`.
3. **Regional Disagreements (Intentional Separation):** `vedic-months.ts` flags `isKshaya: true` without picking a regional dual-name, uses Sunset for `solarRashi` (regional solar calendars vary between sunset, midnight, and sunrise cutoffs), and uses Shukla-to-Krishna Adhika bracketing in Purnimanta.
4. **Atmospheric Refraction & Elevation:** Fixed `34'` sea-level refraction and `elevationMeters = 0` default (`~1–2 min` variance in extreme weather/altitude).

---

## 6. Production Readiness Verdict
The SMARAN independent astronomical and Panchang engine **meets all documented acceptance thresholds** for `1900–2050` (and pure orbital accuracy across `1900–2100`). Integration into production Calendar calculations awaits **Days 81–90** approval.
