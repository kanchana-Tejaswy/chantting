/**
 * Independently generated NASA/JPL Horizons (DE441) geocentric apparent ecliptic
 * reference fixtures:
 * - Coordinates: ObsEcLon / ObsEcLat (IAU76/80 true-of-date ecliptic, airless,
 *   light-time + stellar aberration + gravitational deflection)
 * - Input time scale: UT1 prior to 1962-Jan-20; UTC from 1962-Jan-20 onward.
 * - Future UTC->TDB conversion in Horizons freezes leap seconds at the latest
 *   known bulletin (37s TAI-UTC -> TT-UTC = 69.184s), whereas SMARAN uses
 *   NASA/TP-2006-214141 predicted Delta-T = TT - UT1.
 *
 * Generated via https://ssd.jpl.nasa.gov/api/horizons.api
 */

export interface JplHorizonsFixture {
  label: string;
  category: "epoch" | "leap_boundary" | "moon_phase" | "tithi_boundary" | "season" | "sankranti" | "random";
  isoUtc: string;
  jdUtc: number;
  sunLonDeg: number;
  sunLatDeg: number;
  moonLonDeg: number;
  moonLatDeg: number;
}

export const JPL_HORIZONS_FIXTURES: readonly JplHorizonsFixture[] = [
  {
    "label": "epoch-1900",
    "category": "epoch",
    "isoUtc": "1900-06-15T12:00:00Z",
    "jdUtc": 2415186,
    "sunLonDeg": 83.8907312,
    "sunLatDeg": 0.0001361,
    "moonLonDeg": 293.7948592,
    "moonLatDeg": 3.5829757
  },
  {
    "label": "epoch-1925",
    "category": "epoch",
    "isoUtc": "1925-03-21T03:00:00Z",
    "jdUtc": 2424230.625,
    "sunLonDeg": 359.9916008,
    "sunLatDeg": 0.0000621,
    "moonLonDeg": 314.9038887,
    "moonLatDeg": -0.1831041
  },
  {
    "label": "epoch-1950",
    "category": "epoch",
    "isoUtc": "1950-11-03T18:30:00Z",
    "jdUtc": 2433589.27083333,
    "sunLonDeg": 220.7688135,
    "sunLatDeg": 0.0001154,
    "moonLonDeg": 139.2782648,
    "moonLatDeg": 3.1950603
  },
  {
    "label": "epoch-1975",
    "category": "epoch",
    "isoUtc": "1975-09-12T10:15:00Z",
    "jdUtc": 2442667.92708333,
    "sunLonDeg": 169.0379262,
    "sunLatDeg": 0.0001807,
    "moonLonDeg": 258.1633875,
    "moonLatDeg": 2.0672056
  },
  {
    "label": "rand-1985",
    "category": "random",
    "isoUtc": "1985-07-22T03:17:00Z",
    "jdUtc": 2446268.63680556,
    "sunLonDeg": 119.270863,
    "sunLatDeg": 0.0000941,
    "moonLonDeg": 171.8929803,
    "moonLatDeg": 4.0368067
  },
  {
    "label": "epoch-j2000",
    "category": "epoch",
    "isoUtc": "2000-01-01T12:00:00Z",
    "jdUtc": 2451545,
    "sunLonDeg": 280.3689092,
    "sunLatDeg": 0.0002381,
    "moonLonDeg": 223.323786,
    "moonLatDeg": 5.1707422
  },
  {
    "label": "leap-2000",
    "category": "leap_boundary",
    "isoUtc": "2000-02-29T12:00:00Z",
    "jdUtc": 2451604,
    "sunLonDeg": 340.2058271,
    "sunLatDeg": 0.0000427,
    "moonLonDeg": 275.5362099,
    "moonLatDeg": 2.4241534
  },
  {
    "label": "rand-2012",
    "category": "random",
    "isoUtc": "2012-08-19T21:40:00Z",
    "jdUtc": 2456159.40277778,
    "sunLonDeg": 147.2927216,
    "sunLatDeg": -0.0002238,
    "moonLonDeg": 175.8756535,
    "moonLatDeg": -4.5445755
  },
  {
    "label": "leap-2024",
    "category": "leap_boundary",
    "isoUtc": "2024-02-29T12:00:00Z",
    "jdUtc": 2460370,
    "sunLonDeg": 340.3876192,
    "sunLatDeg": -0.000088,
    "moonLonDeg": 214.4321347,
    "moonLatDeg": -1.652977
  },
  {
    "label": "year-end-2025",
    "category": "leap_boundary",
    "isoUtc": "2025-12-31T23:59:00Z",
    "jdUtc": 2461041.49930556,
    "sunLonDeg": 280.5678696,
    "sunLatDeg": 0.0001915,
    "moonLonDeg": 66.7052283,
    "moonLatDeg": 5.0490288
  },
  {
    "label": "year-start-2026",
    "category": "leap_boundary",
    "isoUtc": "2026-01-01T00:01:00Z",
    "jdUtc": 2461041.50069444,
    "sunLonDeg": 280.5692847,
    "sunLatDeg": 0.0001915,
    "moonLonDeg": 66.7260445,
    "moonLatDeg": 5.0491642
  },
  {
    "label": "makara-sankranti-2026",
    "category": "sankranti",
    "isoUtc": "2026-01-14T09:42:45Z",
    "jdUtc": 2461054.9046875,
    "sunLonDeg": 294.2263632,
    "sunLatDeg": -0.0001357,
    "moonLonDeg": 245.0160184,
    "moonLatDeg": -5.1051471
  },
  {
    "label": "new-moon-2026-01",
    "category": "moon_phase",
    "isoUtc": "2026-01-18T19:52:39Z",
    "jdUtc": 2461059.32822917,
    "sunLonDeg": 298.7325692,
    "sunLatDeg": -0.0000776,
    "moonLonDeg": 298.7378957,
    "moonLatDeg": -3.3668157
  },
  {
    "label": "first-qtr-2026-01",
    "category": "moon_phase",
    "isoUtc": "2026-01-26T04:47:00Z",
    "jdUtc": 2461066.69930556,
    "sunLonDeg": 306.2331667,
    "sunLatDeg": 0.0001612,
    "moonLonDeg": 36.2296293,
    "moonLatDeg": 4.3591564
  },
  {
    "label": "full-moon-2026-03",
    "category": "moon_phase",
    "isoUtc": "2026-03-03T11:38:32Z",
    "jdUtc": 2461102.98509259,
    "sunLonDeg": 342.8985787,
    "sunLatDeg": -0.0000097,
    "moonLonDeg": 162.904023,
    "moonLatDeg": -0.3619217
  },
  {
    "label": "third-qtr-2026-03",
    "category": "moon_phase",
    "isoUtc": "2026-03-11T09:38:00Z",
    "jdUtc": 2461110.90138889,
    "sunLonDeg": 350.8188539,
    "sunLatDeg": -0.0001738,
    "moonLonDeg": 260.8149863,
    "moonLatDeg": -5.1584172
  },
  {
    "label": "vernal-eq-2026",
    "category": "season",
    "isoUtc": "2026-03-20T14:45:36Z",
    "jdUtc": 2461120.115,
    "sunLonDeg": 359.9997402,
    "sunLatDeg": 0.0000959,
    "moonLonDeg": 20.5117969,
    "moonLatDeg": 3.483122
  },
  {
    "label": "mesha-sankranti-2026",
    "category": "sankranti",
    "isoUtc": "2026-04-14T04:08:17Z",
    "jdUtc": 2461144.67241898,
    "sunLonDeg": 24.2297125,
    "sunLatDeg": -0.0000103,
    "moonLonDeg": 340.5974048,
    "moonLatDeg": 0.2223854
  },
  {
    "label": "epoch-2026",
    "category": "epoch",
    "isoUtc": "2026-06-15T06:00:00Z",
    "jdUtc": 2461206.75,
    "sunLonDeg": 84.1735539,
    "sunLatDeg": 0.000132,
    "moonLonDeg": 86.0257266,
    "moonLatDeg": 4.6132218
  },
  {
    "label": "summer-sol-2026",
    "category": "season",
    "isoUtc": "2026-06-21T08:24:00Z",
    "jdUtc": 2461212.85,
    "sunLonDeg": 89.9996519,
    "sunLatDeg": -0.0000526,
    "moonLonDeg": 173.2712264,
    "moonLatDeg": -1.8566788
  },
  {
    "label": "nirjala-start-2026",
    "category": "tithi_boundary",
    "isoUtc": "2026-06-24T12:42:41Z",
    "jdUtc": 2461216.0296412,
    "sunLonDeg": 93.0334006,
    "sunLatDeg": -0.0001357,
    "moonLonDeg": 213.0322775,
    "moonLatDeg": -4.4556438
  },
  {
    "label": "nirjala-end-2026",
    "category": "tithi_boundary",
    "isoUtc": "2026-06-25T14:39:44Z",
    "jdUtc": 2461217.11092593,
    "sunLonDeg": 94.0646997,
    "sunLatDeg": -0.0001501,
    "moonLonDeg": 226.0635741,
    "moonLatDeg": -4.8897651
  },
  {
    "label": "janmashtami-start-2026",
    "category": "tithi_boundary",
    "isoUtc": "2026-09-03T20:55:48Z",
    "jdUtc": 2461287.37208333,
    "sunLonDeg": 161.3731629,
    "sunLatDeg": 0.0001911,
    "moonLonDeg": 65.3718129,
    "moonLatDeg": 5.2454648
  },
  {
    "label": "autumn-eq-2026",
    "category": "season",
    "isoUtc": "2026-09-23T00:05:00Z",
    "jdUtc": 2461306.50347222,
    "sunLonDeg": 179.999838,
    "sunLatDeg": -0.0000086,
    "moonLonDeg": 315.7193686,
    "moonLatDeg": -1.2552559
  },
  {
    "label": "winter-sol-2026",
    "category": "season",
    "isoUtc": "2026-12-21T20:50:00Z",
    "jdUtc": 2461396.36805556,
    "sunLonDeg": 269.9998199,
    "sunLatDeg": 0.0002314,
    "moonLonDeg": 58.9978538,
    "moonLatDeg": 5.0702962
  },
  {
    "label": "year-end-2026",
    "category": "leap_boundary",
    "isoUtc": "2026-12-31T23:59:00Z",
    "jdUtc": 2461406.49930556,
    "sunLonDeg": 280.3196217,
    "sunLatDeg": -0.000071,
    "moonLonDeg": 204.6051449,
    "moonLatDeg": -4.615067
  },
  {
    "label": "vernal-eq-2027",
    "category": "season",
    "isoUtc": "2027-03-20T20:24:00Z",
    "jdUtc": 2461485.35,
    "sunLonDeg": 359.9995113,
    "sunLatDeg": -0.0000499,
    "moonLonDeg": 158.8623045,
    "moonLatDeg": -1.6732218
  },
  {
    "label": "full-moon-2027-05",
    "category": "moon_phase",
    "isoUtc": "2027-05-20T18:58:00Z",
    "jdUtc": 2461546.29027778,
    "sunLonDeg": 59.5455425,
    "sunLatDeg": -0.0002025,
    "moonLonDeg": 243.4171049,
    "moonLatDeg": -4.7491986
  },
  {
    "label": "tithi-boundary-2030",
    "category": "tithi_boundary",
    "isoUtc": "2030-11-11T04:12:00Z",
    "jdUtc": 2462816.675,
    "sunLonDeg": 228.8088797,
    "sunLatDeg": -0.0000029,
    "moonLonDeg": 60.0814124,
    "moonLatDeg": 0.6621971
  },
  {
    "label": "rand-2037",
    "category": "random",
    "isoUtc": "2037-10-09T11:11:00Z",
    "jdUtc": 2465340.96597222,
    "sunLonDeg": 196.5042449,
    "sunLatDeg": 0.0000368,
    "moonLonDeg": 201.6214559,
    "moonLatDeg": 4.998837
  },
  {
    "label": "leap-2040",
    "category": "leap_boundary",
    "isoUtc": "2040-02-29T18:00:00Z",
    "jdUtc": 2466214.25,
    "sunLonDeg": 340.7586879,
    "sunLatDeg": 0.0000478,
    "moonLonDeg": 181.0725965,
    "moonLatDeg": 4.5988942
  },
  {
    "label": "autumn-eq-2045",
    "category": "season",
    "isoUtc": "2045-09-22T15:30:00Z",
    "jdUtc": 2468246.14583333,
    "sunLonDeg": 180.0387065,
    "sunLatDeg": -0.0000322,
    "moonLonDeg": 320.4031258,
    "moonLatDeg": -0.1812319
  },
  {
    "label": "epoch-2050",
    "category": "epoch",
    "isoUtc": "2050-05-11T09:15:00Z",
    "jdUtc": 2469937.88541667,
    "sunLonDeg": 50.8935335,
    "sunLatDeg": 0.0001427,
    "moonLonDeg": 286.5395508,
    "moonLatDeg": 4.3660748
  },
  {
    "label": "epoch-2055",
    "category": "epoch",
    "isoUtc": "2055-01-15T06:00:00Z",
    "jdUtc": 2471647.75,
    "sunLonDeg": 295.0443839,
    "sunLatDeg": -0.0000149,
    "moonLonDeg": 139.4225967,
    "moonLatDeg": 0.0068467
  },
  {
    "label": "leap-2060",
    "category": "leap_boundary",
    "isoUtc": "2060-02-29T12:00:00Z",
    "jdUtc": 2473519,
    "sunLonDeg": 340.6553685,
    "sunLatDeg": -0.000076,
    "moonLonDeg": 310.6099371,
    "moonLatDeg": -5.0767826
  },
  {
    "label": "summer-sol-2065",
    "category": "season",
    "isoUtc": "2065-06-21T01:00:00Z",
    "jdUtc": 2475457.54166667,
    "sunLonDeg": 90.2563424,
    "sunLatDeg": -0.0000662,
    "moonLonDeg": 305.7531404,
    "moonLatDeg": 0.7628417
  },
  {
    "label": "rand-2068",
    "category": "random",
    "isoUtc": "2068-04-04T14:20:00Z",
    "jdUtc": 2476476.09722222,
    "sunLonDeg": 15.6500249,
    "sunLatDeg": 0.00007,
    "moonLonDeg": 46.1302359,
    "moonLatDeg": 1.4973349
  },
  {
    "label": "rand-2075",
    "category": "random",
    "isoUtc": "2075-09-17T07:22:00Z",
    "jdUtc": 2479197.80694444,
    "sunLonDeg": 174.5638796,
    "sunLatDeg": 0.0000697,
    "moonLonDeg": 260.1699222,
    "moonLatDeg": 1.8516675
  },
  {
    "label": "winter-sol-2080",
    "category": "season",
    "isoUtc": "2080-12-21T06:00:00Z",
    "jdUtc": 2481119.75,
    "sunLonDeg": 270.2729336,
    "sunLatDeg": -0.0000815,
    "moonLonDeg": 20.3327988,
    "moonLatDeg": 1.8405736
  },
  {
    "label": "vernal-eq-2085",
    "category": "season",
    "isoUtc": "2085-03-20T05:00:00Z",
    "jdUtc": 2482669.70833333,
    "sunLonDeg": 0.293534,
    "sunLatDeg": 0.0000991,
    "moonLonDeg": 285.5636645,
    "moonLatDeg": 0.7390357
  },
  {
    "label": "rand-2090",
    "category": "random",
    "isoUtc": "2090-08-10T19:45:00Z",
    "jdUtc": 2484639.32291667,
    "sunLonDeg": 138.7066437,
    "sunLatDeg": 0.0000864,
    "moonLonDeg": 324.6332189,
    "moonLatDeg": 2.3337795
  },
  {
    "label": "year-end-2099",
    "category": "leap_boundary",
    "isoUtc": "2099-12-31T23:59:00Z",
    "jdUtc": 2488069.49930556,
    "sunLonDeg": 280.603485,
    "sunLatDeg": 0.0000877,
    "moonLonDeg": 157.401877,
    "moonLatDeg": 1.0925892
  },
  {
    "label": "nonleap-2100-feb28",
    "category": "leap_boundary",
    "isoUtc": "2100-02-28T12:00:00Z",
    "jdUtc": 2488128,
    "sunLonDeg": 339.9566405,
    "sunLatDeg": -0.0001582,
    "moonLonDeg": 213.564103,
    "moonLatDeg": -3.8225653
  },
  {
    "label": "nonleap-2100-mar01",
    "category": "leap_boundary",
    "isoUtc": "2100-03-01T12:00:00Z",
    "jdUtc": 2488129,
    "sunLonDeg": 340.9610296,
    "sunLatDeg": -0.0001846,
    "moonLonDeg": 228.028584,
    "moonLatDeg": -4.6148931
  },
  {
    "label": "epoch-2100",
    "category": "epoch",
    "isoUtc": "2100-12-01T15:45:00Z",
    "jdUtc": 2488404.15625,
    "sunLonDeg": 249.5076396,
    "sunLatDeg": -0.0000552,
    "moonLonDeg": 251.1122349,
    "moonLatDeg": -4.9491831
  }
] as const;
