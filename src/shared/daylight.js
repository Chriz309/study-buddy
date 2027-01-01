'use strict';
// Which light the window shows right now: dawn, day, dusk or night. Pure, no clock of its own.
// Sunrise and sunset are worked out for Potchefstroom (26.7 S, 27.1 E, UTC+2) from the day of the year, so winter evenings get dark earlier.
(function (root) {
  const LAT = -26.7 * Math.PI / 180, LON = 27.1, ZONE = 2, RAD = Math.PI / 180;
  // hours on the clock, for example { rise: 5.3, set: 19.1 }
  function sun(date) {
    const day = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12) - new Date(date.getFullYear(), 0, 0, 12)) / 86400000);
    const tilt = -23.44 * Math.cos(2 * Math.PI / 365 * (day + 10)) * RAD, b = 2 * Math.PI / 364 * (day - 81);
    const clockFix = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;   // the sun runs up to a quarter of an hour early or late
    const half = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(LAT) * Math.sin(tilt)) / (Math.cos(LAT) * Math.cos(tilt))) / RAD / 15, noon = 12 + ZONE - LON / 15 - clockFix;
    return { rise: noon - half, set: noon + half };
  }
  const LIGHTS = ['dawn', 'day', 'dusk', 'night'];
  function lightAt(date) {
    const t = date.getHours() + date.getMinutes() / 60, s = sun(date);
    if (t < s.rise - 0.7 || t >= s.set + 0.6) return 'night';
    return t < s.rise + 1.25 ? 'dawn' : t < s.set - 1.25 ? 'day' : 'dusk';
  }
  const api = { LIGHTS, sun, lightAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Daylight = api;
})(typeof window !== 'undefined' ? window : this);
