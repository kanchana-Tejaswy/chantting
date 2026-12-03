# SMARAN Independent Astronomical Engine — Mathematical Specification

**Programme Phase:** Days 1–15 (Specification)  
**Scope:** Time scales, precession/nutation, solar/lunar coordinates, sunrise/sunset, and Lahiri Ayanamsa.

---

## 1. Time Scales & Julian Day Conversions

### 1.1 Julian Day (JD) from UTC
For a UTC Gregorian instant $(Y, M, D, h, m, s)$ where $D_{\text{frac}} = D + \frac{h + m/60 + s/3600}{24}$:
- If $M \le 2$, set $Y' = Y - 1$, $M' = M + 12$; otherwise $Y' = Y$, $M' = M$.
- $A = \lfloor Y' / 100 \rfloor$, $B = 2 - A + \lfloor A / 4 \rfloor$.
- $\text{JD}_{\text{UTC}} = \lfloor 365.25 (Y' + 4716) \rfloor + \lfloor 30.6001 (M' + 1) \rfloor + D_{\text{frac}} + B - 1524.5$.
- Equivalently, from POSIX epoch milliseconds: $\text{JD}_{\text{UTC}} = 2440587.5 + \frac{t_{\text{ms}}}{86400000}$.

### 1.2 Terrestrial Time ($\text{TT}$) and $\Delta T$
Ephemeris theories (VSOP87, ELP-2000/82, IAU precession/nutation) use **Terrestrial Time ($\text{TT}$)**, related to $\text{UT1} \approx \text{UTC}$ (within $0.9\text{ s}$) by:
$$\text{JD}_{\text{TT}} = \text{JD}_{\text{UTC}} + \frac{\Delta T}{86400}, \qquad T = \frac{\text{JD}_{\text{TT}} - 2451545.0}{36525.0}, \qquad \tau = \frac{T}{10}$$
where $\Delta T$ (seconds) uses **NASA GSFC (Espenak & Meeus, 2006)** piecewise polynomials:
- **2005–2050:** $t = y - 2000$, $\Delta T = 62.92 + 0.32217\,t + 0.005589\,t^2$
- **2050–2150:** $\Delta T = -20 + 32 \left(\frac{y - 1820}{100}\right)^2 - 0.5628\,(2150 - y)$
- **1986–2005:** $t = y - 2000$, $\Delta T = 63.86 + 0.3345\,t - 0.060374\,t^2 + 0.0017275\,t^3 + 0.000651814\,t^4 + 0.00002373599\,t^5$
- Historical intervals (1900–1986, <1900) follow the same NASA/TP-2006-214141 specification.

---

## 2. Earth Obliquity, Precession & Nutation

### 2.1 Mean Obliquity of the Ecliptic ($\varepsilon_0$, IAU 1976 / Laskar)
$$\varepsilon_0 = 23^\circ 26' 21.448'' - 46.8150''\,T - 0.00059''\,T^2 + 0.001813''\,T^3$$

### 2.2 Fundamental Delaunay Arguments (arcseconds $\to$ degrees)
- Mean elongation of Moon from Sun: $D = 297.8501921^\circ + 445267.1114034^\circ T - 0.0018819^\circ T^2 + T^3/545868 - T^4/113065000$
- Mean anomaly of Sun: $M = 357.5291092^\circ + 35999.0502909^\circ T - 0.0001536^\circ T^2 + T^3/24490000$
- Mean anomaly of Moon: $M' = 134.9633964^\circ + 477198.8675055^\circ T + 0.0087414^\circ T^2 + T^3/69699 - T^4/14712000$
- Moon's argument of latitude: $F = 93.2720950^\circ + 483202.0175233^\circ T - 0.0036539^\circ T^2 - T^3/3526000 + T^4/863310000$
- Longitude of ascending node of Moon's mean orbit: $\Omega = 125.0445479^\circ - 1934.1362891^\circ T + 0.0020754^\circ T^2 + T^3/467441 - T^4/60616000$

### 2.3 IAU 1980 Nutation ($\Delta\psi, \Delta\varepsilon$) & True Obliquity ($\varepsilon$)
$$\Delta\psi = \sum_{i} (S_i + S'_i T)\sin(a_i D + b_i M + c_i M' + d_i F + e_i \Omega)$$
$$\Delta\varepsilon = \sum_{i} (C_i + C'_i T)\cos(a_i D + b_i M + c_i M' + d_i F + e_i \Omega)$$
$$\varepsilon = \varepsilon_0 + \Delta\varepsilon$$
Truncating at terms $\ge 0.0001''$ (63 IAU 1980 terms) yields `< 0.05"` precision in $\Delta\psi$ and $\Delta\varepsilon$.

---

## 3. Solar Position (Truncated VSOP87D)

Earth's heliocentric ecliptic longitude $L$ (radians) and radius vector $R$ (AU) referred to the **mean equinox of date**:
$$L = \frac{L_0(\tau) + L_1(\tau)\tau + L_2(\tau)\tau^2 + L_3(\tau)\tau^3 + L_4(\tau)\tau^4 + L_5(\tau)\tau^5}{10^8}$$
where each $L_k(\tau) = \sum_j A_{k,j} \cos(B_{k,j} + C_{k,j}\tau)$, and similarly for $R(\tau)$ and $B(\tau)$ (heliocentric latitude, $|B| < 0.0004^\circ$).

- **Geocentric geometric Sun longitude (mean equinox of date):**
  $$\lambda_{\odot,\text{geom}} = (L \cdot \frac{180}{\pi} + 180^\circ) \bmod 360^\circ$$
- **Conversion to apparent Sun longitude (true equinox of date):**
  $$\lambda_{\odot,\text{app}} = \lambda_{\odot,\text{geom}} + \Delta\psi - \frac{20.4898''}{3600 \cdot R}$$
  (including nutation in longitude $\Delta\psi$ and stellar aberration $-20.4898''/R$, plus tiny FK5-to-VSOP87 frame correction $\approx -0.09033''$).

---

## 4. Lunar Position (Truncated ELP-2000/82)

Using the Delaunay arguments $(D, M, M', F)$ and mean lunar longitude:
$$L' = 218.3164477^\circ + 481267.88123421^\circ T - 0.0015786^\circ T^2 + \frac{T^3}{538841} - \frac{T^4}{65194000}$$
Solar eccentricity factor $E = 1 - 0.002516\,T - 0.0000074\,T^2$ multiplies terms containing $\pm M$ ($E^1$) and $\pm 2M$ ($E^2$).

- **Mean-equinox-of-date geocentric lunar longitude & latitude:**
  $$\lambda_{\text{Moon,geom}} = L' + \frac{\Sigma_\ell}{10^6}, \qquad \beta_{\text{Moon}} = \frac{\Sigma_b}{10^6}, \qquad \Delta_{\text{km}} = 385000.56 + \frac{\Sigma_r}{1000}$$
- **Apparent lunar longitude (true equinox of date):**
  $$\lambda_{\text{Moon,app}} = \lambda_{\text{Moon,geom}} + \Delta\psi$$
  *(Note: lunar aberration is $\sim 0.7''$ and light-time is $\sim 1.3\text{ s}$, handled consistently with Tithi elongation conventions.)*

---

## 5. Coordinate Transformations & Topocentric Sunrise/Sunset

### 5.1 Ecliptic to Equatorial (True Equinox of Date)
$$\tan\alpha = \frac{\sin\lambda\cos\varepsilon - \tan\beta\sin\varepsilon}{\cos\lambda}, \qquad \sin\delta = \sin\beta\cos\varepsilon + \cos\beta\sin\varepsilon\sin\lambda$$

### 5.2 Greenwich Apparent Sidereal Time (GAST)
$$\theta_0 = 280.46061837^\circ + 360.98564736629^\circ (\text{JD}_{\text{UT1}} - 2451545.0) + 0.000387933\,T^2 - \frac{T^3}{38710000}$$
$$\text{GAST} = \theta_0 + \Delta\psi\cos\varepsilon$$

### 5.3 Topocentric Sunrise & Sunset (Iterative Solver)
For observer latitude $\phi$, longitude $\lambda_{\text{obs}}$ (east positive), and elevation $h_m$:
- Standard horizon altitude $h_0 = -0^\circ 50' - \text{dip}(h_m)$, where $\text{dip}(h_m) \approx 0.0293^\circ \sqrt{\max(0, h_m)}$.
- Hour angle $H_0$:
  $$\cos H_0 = \frac{\sin h_0 - \sin\phi\sin\delta}{\cos\phi\cos\delta}$$
- Iterative refinement (3–5 iterations from local solar transit $m_0 = \frac{\alpha - \lambda_{\text{obs}} - \theta_0(\text{0h UT})}{360^\circ}$) converges to `< 0.5 seconds`.

---

## 6. Time-Dependent Lahiri (Chitra Paksha) Ayanamsa

- **Reference Epoch:** Apparent Chitra Paksha Ayanamsa at J2000.0 = $23^\circ 51' 25.5324'' = 85885.5324''$ (IAE / Rashtriya Panchang).
- **Mean Baseline at J2000.0:** $A_{\text{mean},0} = 85885.5324'' - \Delta\psi(\text{J2000.0}) \approx 85899.57''$.
- **Time-Dependent Mean & True Ayanamsa:**
  $$A_{\text{mean}}(T) = \frac{A_{\text{mean},0} + 5029.0966''\,T + 1.11161''\,T^2 - 0.000113''\,T^3}{3600}$$
  $$A_{\text{true}}(t) = A_{\text{mean}}(T) + \frac{\Delta\psi(t)}{3600}$$
- **Sidereal (Nirayana) Longitudes:**
  $$\lambda_{\text{sid}} = (\lambda_{\text{app}} - A_{\text{true}}(t)) \bmod 360^\circ$$
