# SMARAN Independent Astronomical Engine — IP Provenance & Legal Governance

**Programme Phase:** Days 1–15 (Specification & IP Provenance)  
**Status:** Planning / Pre-Implementation (No production code written)

---

## 1. Ownership & Clean-Room Mandate

SMARAN's goal is full intellectual-property independence for its astronomical and Vedic calendar engine:

1. **Zero Third-Party Code Reuse:** SMARAN will **not** copy, fork, translate, adapt, or bundle Don Cross's `astronomy-engine`, nor any other open-source or commercial astronomical software library.
2. **Zero External Runtime Ephemeris Dependencies:** The final engine will have **zero** npm dependencies for astronomical calculations.
3. **Original Source Ownership:** All TypeScript modules, data structures, root-finding solvers, and tests written under `src/lib/calendar/` will be original works authored for SMARAN, owned by SMARAN, and maintained independently.
4. **Distinction Between Math/Facts and Code:** Under U.S. copyright law (17 U.S.C. § 102(b)) and the Berne Convention (Art. 2(8)), mathematical equations, physical laws, astronomical theories, and factual celestial constants are not copyrightable. Only specific software implementations, commercial book prose, and curated proprietary compilations are protected. SMARAN implements published mathematical equations from scratch in clean-room TypeScript.

---

## 2. Provenance & Legal Status of All Planned References

| Reference / Standard | Author / Institution | Publication / Identifier | Legal / License Status | Planned Usage in SMARAN |
| :--- | :--- | :--- | :--- | :--- |
| **USNO Circular 179** (*The IAU Resolutions on Astronomical Reference Systems, Time Scales, and Earth Rotation Models*) | George H. Kaplan, U.S. Naval Observatory (2005) | USNO Circular No. 179 | **Public Domain** (U.S. Federal Government work, 17 U.S.C. § 105) | Time scales ($\text{UTC}, \text{TAI}, \text{TT}$), precession/nutation frames, sidereal time (GMST/GAST). |
| **Explanatory Supplement to the Astronomical Almanac** | U.S. Naval Observatory & HM Nautical Almanac Office | 3rd ed. (Urban & Seidelmann) | **Public Domain** U.S. Government / IAU mathematical standards (factual equations) | Coordinate transformations, aberration (`20.49552"`), solar/lunar apparent place definitions. |
| **NASA $\Delta T$ Polynomials** (*Five Millennium Canon of Solar Eclipses*) | Fred Espenak & Jean Meeus, NASA GSFC (2006) | NASA/TP-2006-214141 | **Public Domain** (U.S. Federal Government work, 17 U.S.C. § 105) | Piecewise polynomial approximations for $\Delta T = \text{TT} - \text{UT1}$ (1900–2150+). |
| **NOAA Solar Calculation & Atmospheric Refraction** | NOAA Global Monitoring Laboratory / Albion D. Taylor | *NOAA TM ERL ARL-94* ("The NOAA Solar Ephemeris Program") | **Public Domain** (U.S. Federal Government work, 17 U.S.C. § 105) | Solar hour-angle sunrise/sunset formulation, zenith distance $90^\circ 50'$, elevation dip. |
| **IAU 1976 Precession & IAU 1980 Nutation** | International Astronomical Union (Lieske et al. 1977; Wahr 1981) | *A&A* 58, 1–16; *Geophys. J. R. Astron. Soc.* 64 | Published scientific standard; mathematical coefficients are non-copyrightable scientific facts | General precession in longitude, $\Delta\psi$, $\Delta\varepsilon$, mean/true obliquity $\varepsilon_0, \varepsilon$. |
| **VSOP87D Planetary Theory** (*Variations Séculaires des Orbites Planétaires*) | P. Bretagnon & G. Francou, Bureau des Longitudes / IMCCE (1988) | *Astronomy & Astrophysics* 202, 309–315 | Openly distributed scientific theory & raw series (IMCCE/CDS); clean-room implementation permitted | Truncated Earth heliocentric longitude/radius series ($L_0, L_1, L_2$; $R_0, R_1$) for geocentric solar position. |
| **ELP-2000/82 Lunar Theory** (*Éphéméride Lunaire Parisienne*) | M. Chapront-Touzé & J. Chapront, Bureau des Longitudes (1983) | *Astronomy & Astrophysics* 124, 50–62 | Scientific theory in peer-reviewed literature. **Restriction:** Commercial books/compilations (e.g., Willmann-Bell) will NOT be copied | Clean-room evaluation of truncated *A&A* periodic terms for lunar longitude, latitude, and distance. |
| **Indian Astronomical Ephemeris / Lahiri Ayanamsa** | Positional Astronomy Centre (Kolkata) / Calendar Reform Committee (1955) | Government of India / IAE | **Public Standard** (Government of India official astronomical convention) | Chitra Paksha (Spica = $180^\circ$) epoch (`23°51'25.5324"` apparent at J2000.0) & time-dependent precession. |
| **Surya Siddhanta / Hari-bhakti-vilasa** | Classical Vedic texts | Traditional public heritage | **Public Domain** (historical/cultural texts) | Classical Panchang definitions (Tithi, Nakshatra, Yoga, Karana, Vara, Adhika/Kshaya Masa). |

---

## 3. Prohibited Sources & Clean-Room Safeguards

To guarantee zero IP contamination during Days 16–90:

1. **No Code Inspection of `astronomy-engine` During Implementation:** Engineers implementing `src/lib/calendar/ephemeris/` must derive and write code solely from the mathematical equations in `ASTRONOMICAL_SPECIFICATION.md`, never reading `node_modules/astronomy-engine/` for implementation patterns or constants.
2. **No GPL/Copyleft Code:** No GNU GPL or AGPL libraries (e.g., Swiss Ephemeris GPL edition) will be copied, linked, or translated.
3. **No Commercial Book Code:** No verbatim code or proprietary coefficient tables from copyrighted books (such as *Astronomical Algorithms* or *Lunar Tables and Programs*) will be copied.
4. **Full Removal Gate:** Upon completion and validation of Days 16–80, `astronomy-engine` will be uninstalled from `package.json` / `package-lock.json` and removed from `THIRD_PARTY_LICENSES.md` during Days 81–90.
