# SMARAN Independent Astronomical Engine — Calculation Conventions

**Programme Phase:** Days 1–15 (Conventions)

---

## 1. Reference Frame Consistency

Every coordinate produced by SMARAN's engine carries an explicit frame tag:

1. **Solar & Lunar Tropical Longitudes:** Apparent geocentric ecliptic longitude referred to the **true equinox of date** ($\lambda_{\odot,\text{app}}, \lambda_{\text{Moon,app}}$). Both include nutation in longitude $\Delta\psi(t)$ so their difference (elongation) is strictly frame-consistent.
2. **Sidereal (Nirayana) Longitudes:** Computed by subtracting **True Chitra Paksha (Lahiri) Ayanamsa** $A_{\text{true}}(t) = A_{\text{mean}}(T) + \Delta\psi(t)$ from apparent true-equinox-of-date longitudes. Nutation cancels cleanly without introducing mean/true frame mismatch.
3. **Geocentric vs. Topocentric Tithi/Nakshatra:** Following standard Indian Panchang practice (IAE / DrikPanchang), Tithi, Nakshatra, Yoga, and Karana are **geocentric** (independent of observer parallax), while **sunrise, sunset, and civil day boundaries** are **topocentric** for the observer's `(latitude, longitude, elevationMeters, timezone)`.

---

## 2. Sunrise & Sunset Conventions

- **Solar Limb Definition:** **Upper limb** of the Sun crossing the geometric horizon ($0^\circ$).
- **Atmospheric Refraction:** Standard $34'$ ($0.5667^\circ$) at sea level ($1013.25\text{ hPa}, 10^\circ\text{C}$) plus $16'$ solar semidiameter, yielding center altitude $h_0 = -50' = -0.8333^\circ$.
- **Observer Elevation:** Optional `elevationMeters` (default `0 m`) applies horizon dip $-0.0293^\circ\sqrt{h_m}$.
- **Local Search Anchor:** Searches begin at `00:00:00` **local civil midnight** in the observer's IANA timezone (converted to UTC), never `00:00:00 UTC`, preventing skipped sunrises when local sunrise precedes `00:00 UTC` (e.g., `05:24 IST` < `05:30 IST`).
- **Polar Fallback:** At latitudes where the Sun does not rise/set on a civil date, `sunrise`/`sunset` return `null` and Panchang limbs fall back to local solar/civil midday.

---

## 3. Panchang Limb Conventions

- **Tithi (1–30):** $\lfloor ((\lambda_{\text{Moon,app}} - \lambda_{\odot,\text{app}}) \bmod 360^\circ) / 12^\circ \rfloor + 1$. `1..15` = Shukla Paksha, `16..30` = Krishna Paksha. Daily primary Tithi = **Udaya Tithi** (active at local sunrise).
- **Nakshatra (1–27):** $\lfloor \lambda_{\text{Moon,sid}} / (360^\circ / 27) \rfloor + 1$ (Ashwini..Revati), Pada $1..4$ (`3°20'` each).
- **Yoga (1–27):** $\lfloor ((\lambda_{\odot,\text{sid}} + \lambda_{\text{Moon,sid}}) \bmod 360^\circ) / (360^\circ / 27) \rfloor + 1$ (Vishkambha..Vaidhriti).
- **Karana (1–60):** Half-Tithi ($6^\circ$ elongation). Fixed: `1 = Kimstughna`, `58 = Shakuni`, `59 = Chatushpada`, `60 = Naga`; repeating `2..57` cycle `Bava, Balava, Kaulava, Taitila, Garaja, Vanija, Vishti`.
- **Vara (0–6):** Civil/sunrise weekday (`Ravivara..Shanivara`) in the observer's local IANA date.

---

## 4. Vedic Month Conventions

- **Amanta (Telangana/AP/Karnataka/Maharashtra):** Bounded by `[prevNewMoon, nextNewMoon)`. Named for the sidereal Rashi entered by the single Sankranti in that window; `0` Sankrantis $\to$ **Adhika Masa** (named for the upcoming Rashi); `2` Sankrantis $\to$ **Kshaya Masa** flagged.
- **Purnimanta (North India / Gaudiya):** Matches Amanta in Shukla Paksha and during Adhika Masa; advances by `+1` regular lunar month in regular Krishna Paksha.
- **Tamil Solar (Tamil Nadu):** Sidereal Sun Rashi (`Mesha = Chithirai` .. `Meena = Panguni`) evaluated at local sunset (standard Tamil Sankranti day-assignment rule).
