# SMARAN — Production Calendar Adapter Contract

**Programme Phase:** Days 81–90 (Final Engine Hardening)  
**Status:** Documented Contract Only — **Not** integrated into `src/lib/calendar/` or production UI.  
**TypeScript Contract:** [calendar-adapter-contract.ts](file:///d:/chantting%20app/chantting/src/lib/smaran-astronomy/calendar-adapter-contract.ts)

---

## 1. Architectural Separation Rules

1. **Preserve Existing Calendar UI & Data:** Existing [types.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/types.ts) (`CalendarDay`, `MonthCalendarData`), API routes (`/api/calendar`), database schemas, and historical user Sādhana/Satsang data remain untouched.
2. **Preserve Legacy Adapter Until Cutover:** [astronomy-adapter.ts](file:///d:/chantting%20app/chantting/src/lib/calendar/astronomy-adapter.ts) continues to serve production Calendar queries until an explicit cutover milestone is approved.
3. **Regional System ≠ Religious Tradition:**
   - `regionalCalendarSystem`: `"amanta" | "purnimanta" | "tamil_solar"` selects how `vedic-months.ts` labels lunar/solar months.
   - `religiousTradition`: `"gaudiya_vaishnava" | "iskcon" | "vaishnava_general" | "smarta" | "generic_panchang"` is an explicit user preference passed through to a future observance layer.
   - **Hard Rule:** `religiousTradition` MUST NEVER be inferred from `observer.latitude`, `observer.longitude`, or `observer.timezone`.
4. **Panchang ≠ Festival Observance:** `SmaranCalendarEngineAdapter.computePanchangForDay()` returns astronomical Panchang limbs (`tithiAtSunrise`, `nakshatraAtSunrise`, `yogaAtSunrise`, `karanaAtSunrise`, `vara`, sunrise/sunset, and `vedicMonths`). Festival matching, Ekadashi Viddha, and Parana rules live strictly outside `src/lib/smaran-astronomy/`.

---

## 2. Adapter Input & Output Mapping

### Request (`CalendarEngineRequest`)
- `dateStr`: `"YYYY-MM-DD"` civil date.
- `observer`: `{ latitude, longitude, elevationMeters?, timezone }` (explicit user-selected location and IANA timezone).
- `regionalCalendarSystem`: explicit user selection (`"amanta" | "purnimanta" | "tamil_solar"`).
- `religiousTradition`: explicit user selection (never inferred).

### Mapping to Existing `CalendarDay` Fields (Future Cutover)
| Existing `CalendarDay` Field | Future SMARAN Engine Source |
| :--- | :--- |
| `tithiNumber`, `tithiName`, `tithiDevanagari`, `paksha` | `panchangDay.tithiAtSunrise` |
| `vedicMonth`, `vedicMonthDevanagari`, `presidingDeity` | `vedicMonths.amanta` / `purnimanta` / `solarRashi` based on `regionalCalendarSystem` |
| `festivals`, `isEkadashi`, `isMajorFestival`, `fastingType`, `paranaTime` | Downstream observance layer (NOT computed by `smaran-astronomy`) |
| `satsangEvents`, `sadhana` | Existing Supabase/DB services (untouched) |

---

## 3. Safe Error & Unsupported-Date Behavior

| Condition | Engine Behavior | Adapter / UI Guidance |
| :--- | :--- | :--- |
| **Invalid `dateStr`** (e.g. `"2026-02-30"`, malformed string) | Throws `RangeError` in `localCivilMidnightToUtc` | Reject at API boundary (`400 Bad Request`) or surface validation message. |
| **Invalid `observer`** (`lat ∉ [-90, 90]`, `lon ∉ [-180, 180]`, `elev ∉ [-500, 10000]`, invalid/empty IANA `timezone`) | Throws `RangeError` in `validateObserver` | Reject invalid user settings; never fall back silently to server/browser timezone. |
| **Dates outside `1900–2100 CE`** | `diagnostics.withinSupportedRange = false`, `deltaTStatus = "extrapolated_outside_range"`, `deltaTUncertaintySeconds = 300` | Display non-blocking accuracy banner ("Outside 1900–2100 high-precision range") or restrict date picker range. |
| **Future `2051–2100 CE`** | `withinSupportedRange = true`, `deltaTStatus = "predicted_long_term"` | Expose `deltaTUncertaintySeconds` in diagnostics; UT-referenced Tithi boundaries carry `~1–2 min` $\Delta T$ uncertainty. |
| **Polar Day / Polar Night** (`sunriseUtc === null`) | `anchorType = "solar_transit_fallback"`, `diagnostics.polarFallbackApplied = true` | Display "No sunrise (polar day/night); anchored to local solar transit" instead of crashing or fabricating a sunrise time. |
