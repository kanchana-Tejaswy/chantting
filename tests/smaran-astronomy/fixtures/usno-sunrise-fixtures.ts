/**
 * Independently generated U.S. Naval Observatory (USNO) Sunrise/Sunset fixtures.
 * Source: https://aa.usno.navy.mil/api/rstt/oneday
 * Convention: Upper solar limb crossing geometric horizon with standard 34' refraction
 * and 16' semidiameter (-50' center altitude), rounded to nearest minute in local civil time.
 */

export interface UsnoSunriseFixture {
  cityId: string;
  cityName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  date: string;
  tzOffsetHours: number;
  usnoRiseLocal: string | null;
  usnoSetLocal: string | null;
}

export const USNO_SUNRISE_FIXTURES: readonly UsnoSunriseFixture[] = [
  {
    "cityId": "hyderabad",
    "cityName": "Hyderabad, India",
    "latitude": 17.385,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
    "date": "2026-01-15",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:49",
    "usnoSetLocal": "18:02"
  },
  {
    "cityId": "hyderabad",
    "cityName": "Hyderabad, India",
    "latitude": 17.385,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
    "date": "2026-03-20",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:20",
    "usnoSetLocal": "18:27"
  },
  {
    "cityId": "hyderabad",
    "cityName": "Hyderabad, India",
    "latitude": 17.385,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
    "date": "2026-06-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "05:43",
    "usnoSetLocal": "18:53"
  },
  {
    "cityId": "hyderabad",
    "cityName": "Hyderabad, India",
    "latitude": 17.385,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
    "date": "2026-09-23",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:05",
    "usnoSetLocal": "18:12"
  },
  {
    "cityId": "hyderabad",
    "cityName": "Hyderabad, India",
    "latitude": 17.385,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
    "date": "2026-12-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:41",
    "usnoSetLocal": "17:47"
  },
  {
    "cityId": "chennai",
    "cityName": "Chennai, India",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timezone": "Asia/Kolkata",
    "date": "2026-01-15",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:35",
    "usnoSetLocal": "18:01"
  },
  {
    "cityId": "chennai",
    "cityName": "Chennai, India",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timezone": "Asia/Kolkata",
    "date": "2026-03-20",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:13",
    "usnoSetLocal": "18:20"
  },
  {
    "cityId": "chennai",
    "cityName": "Chennai, India",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timezone": "Asia/Kolkata",
    "date": "2026-06-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "05:44",
    "usnoSetLocal": "18:38"
  },
  {
    "cityId": "chennai",
    "cityName": "Chennai, India",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timezone": "Asia/Kolkata",
    "date": "2026-09-23",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "05:58",
    "usnoSetLocal": "18:04"
  },
  {
    "cityId": "chennai",
    "cityName": "Chennai, India",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timezone": "Asia/Kolkata",
    "date": "2026-12-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:26",
    "usnoSetLocal": "17:48"
  },
  {
    "cityId": "vrindavan",
    "cityName": "Vrindavan, India",
    "latitude": 27.5806,
    "longitude": 77.7006,
    "timezone": "Asia/Kolkata",
    "date": "2026-01-15",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "07:11",
    "usnoSetLocal": "17:46"
  },
  {
    "cityId": "vrindavan",
    "cityName": "Vrindavan, India",
    "latitude": 27.5806,
    "longitude": 77.7006,
    "timezone": "Asia/Kolkata",
    "date": "2026-03-20",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:23",
    "usnoSetLocal": "18:30"
  },
  {
    "cityId": "vrindavan",
    "cityName": "Vrindavan, India",
    "latitude": 27.5806,
    "longitude": 77.7006,
    "timezone": "Asia/Kolkata",
    "date": "2026-06-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "05:24",
    "usnoSetLocal": "19:18"
  },
  {
    "cityId": "vrindavan",
    "cityName": "Vrindavan, India",
    "latitude": 27.5806,
    "longitude": 77.7006,
    "timezone": "Asia/Kolkata",
    "date": "2026-09-23",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "06:08",
    "usnoSetLocal": "18:15"
  },
  {
    "cityId": "vrindavan",
    "cityName": "Vrindavan, India",
    "latitude": 27.5806,
    "longitude": 77.7006,
    "timezone": "Asia/Kolkata",
    "date": "2026-12-21",
    "tzOffsetHours": 5.5,
    "usnoRiseLocal": "07:05",
    "usnoSetLocal": "17:29"
  },
  {
    "cityId": "new_york",
    "cityName": "New York, USA",
    "latitude": 40.7128,
    "longitude": -74.006,
    "timezone": "America/New_York",
    "date": "2026-01-15",
    "tzOffsetHours": -5,
    "usnoRiseLocal": "07:18",
    "usnoSetLocal": "16:53"
  },
  {
    "cityId": "new_york",
    "cityName": "New York, USA",
    "latitude": 40.7128,
    "longitude": -74.006,
    "timezone": "America/New_York",
    "date": "2026-03-20",
    "tzOffsetHours": -4,
    "usnoRiseLocal": "06:59",
    "usnoSetLocal": "19:08"
  },
  {
    "cityId": "new_york",
    "cityName": "New York, USA",
    "latitude": 40.7128,
    "longitude": -74.006,
    "timezone": "America/New_York",
    "date": "2026-06-21",
    "tzOffsetHours": -4,
    "usnoRiseLocal": "05:25",
    "usnoSetLocal": "20:31"
  },
  {
    "cityId": "new_york",
    "cityName": "New York, USA",
    "latitude": 40.7128,
    "longitude": -74.006,
    "timezone": "America/New_York",
    "date": "2026-09-23",
    "tzOffsetHours": -4,
    "usnoRiseLocal": "06:45",
    "usnoSetLocal": "18:51"
  },
  {
    "cityId": "new_york",
    "cityName": "New York, USA",
    "latitude": 40.7128,
    "longitude": -74.006,
    "timezone": "America/New_York",
    "date": "2026-12-21",
    "tzOffsetHours": -5,
    "usnoRiseLocal": "07:17",
    "usnoSetLocal": "16:32"
  },
  {
    "cityId": "london",
    "cityName": "London, UK",
    "latitude": 51.5074,
    "longitude": -0.1278,
    "timezone": "Europe/London",
    "date": "2026-01-15",
    "tzOffsetHours": 0,
    "usnoRiseLocal": "07:59",
    "usnoSetLocal": "16:21"
  },
  {
    "cityId": "london",
    "cityName": "London, UK",
    "latitude": 51.5074,
    "longitude": -0.1278,
    "timezone": "Europe/London",
    "date": "2026-03-20",
    "tzOffsetHours": 0,
    "usnoRiseLocal": "06:03",
    "usnoSetLocal": "18:13"
  },
  {
    "cityId": "london",
    "cityName": "London, UK",
    "latitude": 51.5074,
    "longitude": -0.1278,
    "timezone": "Europe/London",
    "date": "2026-06-21",
    "tzOffsetHours": 1,
    "usnoRiseLocal": "04:43",
    "usnoSetLocal": "21:22"
  },
  {
    "cityId": "london",
    "cityName": "London, UK",
    "latitude": 51.5074,
    "longitude": -0.1278,
    "timezone": "Europe/London",
    "date": "2026-09-23",
    "tzOffsetHours": 1,
    "usnoRiseLocal": "06:48",
    "usnoSetLocal": "18:57"
  },
  {
    "cityId": "london",
    "cityName": "London, UK",
    "latitude": 51.5074,
    "longitude": -0.1278,
    "timezone": "Europe/London",
    "date": "2026-12-21",
    "tzOffsetHours": 0,
    "usnoRiseLocal": "08:04",
    "usnoSetLocal": "15:53"
  }
] as const;
