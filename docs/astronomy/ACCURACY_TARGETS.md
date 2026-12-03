# SMARAN Independent Astronomical Engine — Accuracy Targets & Error Budgets

**Programme Phase:** Days 1–15 (Accuracy Targets)  
**Valid Temporal Range:** 1900–2100 CE (primary target: 2020–2040 CE)

---

## 1. Quantitative Accuracy Targets

| Calculation | Target Accuracy (1900–2100) | Governing Physical Sensitivity | Notes / Limitations |
| :--- | :--- | :--- | :--- |
| **$\Delta T = \text{TT} - \text{UT1}$** | `≤ 1.0 s` (2000–2050) | NASA Espenak & Meeus polynomials | Future decades (>2035) depend on Earth's irregular rotation; `1 s` $\Delta T$ error = `0.04"` Sun / `0.55"` Moon (`< 1 s` on Tithi). |
| **Nutation ($\Delta\psi, \Delta\varepsilon$)** | `≤ 0.1"` | 63-term IAU 1980 series | Sufficient for `< 2.5 s` solar Sankranti impact. |
| **Solar Apparent Longitude ($\lambda_{\odot,\text{app}}$)** | `≤ 2"` (`≤ 0.0006°`) | Truncated VSOP87D ($L_0, L_1, L_2$) | Sun moves `~2.46"/min`; `2"` = **`< 1 min`** on Sankranti. |
| **Lunar Apparent Longitude ($\lambda_{\text{Moon,app}}$)** | `≤ 15"` (`≤ 0.004°`) | Truncated ELP-2000/82 (~60 lon terms) | Moon moves `~33"/min`; `15"` = **`< 30 s`** on Tithi/Nakshatra. |
| **New Moon & Full Moon Instants** | `≤ 1.0 min` vs. USNO | $\lambda_{\text{Moon,app}} - \lambda_{\odot,\text{app}} = 0^\circ, 180^\circ$ | Combined Sun + Moon error `< 17"` $\approx 33\text{ s}$. |
| **Sunrise & Sunset** | `≤ 1.5 min` ($|\phi| < 60^\circ$) | Iterative hour-angle + `34'` refraction | Local weather/pressure/terrain can shift real-world refraction by `1–2 min`. |
| **Tithi Boundaries (1–30)** | `≤ 1.5 min` vs. DrikPanchang | Bisection on elongation ($12^\circ$ steps) | Purely astronomical; excludes festival Viddha rules. |
| **Nakshatra Boundaries (1–27)** | `≤ 1.5 min` vs. DrikPanchang | Bisection on $\lambda_{\text{Moon,sid}}$ ($13^\circ 20'$) | Includes True Lahiri Ayanamsa. |
| **Yoga & Karana Boundaries** | `≤ 2.0 min` (Yoga), `≤ 1.5 min` (Karana) | Bisection on sum / $6^\circ$ elongation | Yoga combines Sun+Moon sidereal rates. |
| **Solar Sidereal Ingress (Sankranti)** | `≤ 1.5 min` vs. DrikPanchang | Bisection on $\lambda_{\odot,\text{sid}}$ ($30^\circ$ steps) | Requires `< 2"` solar longitude + IAE True Lahiri. |

---

## 2. Known Approximations & Boundary Limitations

1. **Polar Latitudes ($|\phi| \ge 66.5^\circ$):** Midnight Sun / Polar Night days have `sunrise: null` or `sunset: null`; daily Panchang anchors fall back to local solar/civil midday.
2. **Historical/Far-Future $\Delta T$:** Before 1900 or after 2050, $\Delta T$ uncertainty grows (`~5–30 s` by 2100), which shifts lunar events by up to `~30 s`.
3. **Topocentric Lunar Parallax:** Following Indian Panchang standards, Tithi/Nakshatra are geocentric; topocentric Moon position is not used for Panchang limbs.
4. **Atmospheric Refraction:** Fixed standard `34'` refraction at `1013.25 hPa, 10°C`; extreme temperature/pressure anomalies are not modeled.
