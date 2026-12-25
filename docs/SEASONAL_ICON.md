# Seasonal app icon

The EnVizion Life icon changes through the year with the US calendar. The logo
itself is never altered; only the background and decoration change. The date
comes from the person's own device, so nothing has to be released on the day.

| Icon | Shows |
| --- | --- |
| New Year | Dec 27 – Jan 2 |
| Winter | Jan 3 – Mar 19, around the holidays below |
| Valentine's Day | Feb 7 – 14 |
| St. Patrick's Day | Mar 10 – 17 |
| Spring | Mar 20 – Jun 19 |
| Easter | Palm Sunday – Easter Sunday |
| Summer | Jun 20 – Sep 21 |
| Independence Day | Jun 28 – Jul 5 |
| Fall | Sep 22 – Nov 9 |
| Halloween | Oct 15 – 31 |
| Thanksgiving | Nov 10 – Thanksgiving Day |
| Christmas | Day after Thanksgiving – Dec 26 |

Dates live in `src/seasonalIcon.ts`.

## Where it changes

- **Android app:** the home-screen icon switches as the person leaves the app.
  Needs a build that includes the icons; older APKs keep the official icon.
- **Browser tab:** switches when the page opens.
- **iPhone Home Screen web app:** gets the icon for the day it was added. iOS
  never refreshes that icon; removing and re-adding the app updates it.
- **Native iOS build:** the icons are bundled but not switched automatically,
  because iOS shows a system alert on every change.

## Changing the artwork

Each season has two 1024 × 1024 PNGs in `assets/seasonal`: `<Name>.png` is the
full square icon, and `<Name>-android.png` has extra background around it,
because Android shows only the middle two thirds.
