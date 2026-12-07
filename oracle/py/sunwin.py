"""Canonical sunrise search — astro-core §6.2 with Review log change 7 (spec clarification shared by both
implementations; written from the spec text, not from the TypeScript code).

SE rise_trans results depend on the search start (up to ~0.17 s; even a 1e-9 d change of the start can change the
result) and, with SE_BIT_HINDU_RISING, a search started < ~10 min after a sunrise can return a wrong "next" sunrise.
So every sunrise is the result of ONE search per local-mean day, from a start that depends only on (day, longitude):

    window index  w(t) = floor(t + 0.75 + lon/360)
    search start  A(n) = (n - 0.75) - lon/360          (18:00 local mean time of the civil day before LMT day n)
    sunrise(n)    r = nextRise(A(n)); NONE if r is NONE or r >= A(n) + 1

sunriseOnCivilDate(Y,M,D) = first of sunrise(n), sunrise(n+1) that is >= jd0 = julday(Y,M,D,0) - lon/360,
                            n = julday(Y,M,D,0) + 0.5
sunriseBefore(t)          = latest sunrise(k) <= t for k = w(t), w(t)-1, w(t)-2, provided it is > t - 2; else NONE
nextSunriseAfter(r)       = first sunrise(k) > r for k = w(r)+1, w(r)+2; else NONE

Every function takes `next_rise(jd_start) -> jd | None` (AC §6.2 nextRise for the definition in use), so the same
rule serves every module and every sunrise definition.
"""

import math


def window_of(t, lon):
    """AC §6.2 RL7: w(t) = floor(t + 0.75 + lon/360)."""
    return int(math.floor(t + 0.75 + lon / 360.0))


def search_start(n, lon):
    """AC §6.2 RL7: A(n) = (n - 0.75) - lon/360 (same operation order as the spec, so the double is reproducible)."""
    return (n - 0.75) - lon / 360.0


def canonical_sunrise(n, lon, next_rise):
    """AC §6.2 RL7: the sunrise of window n, or None."""
    a = search_start(n, lon)
    r = next_rise(a)
    return r if (r is not None and r < a + 1.0) else None


def sunrise_on_civil_date(jd_midnight, lon, next_rise):
    """AC §6.2 sunriseOnCivilDate; jd_midnight = julday(Y, M, D, 0.0)."""
    jd0 = jd_midnight - lon / 360.0
    n = int(round(jd_midnight + 0.5))
    for k in (n, n + 1):
        r = canonical_sunrise(k, lon, next_rise)
        if r is not None and r >= jd0:
            return r
    return None


def sunrise_before(t, lon, next_rise):
    """AC §6.2 sunriseBefore: the sunrise starting the Hindu day containing t (None if polar)."""
    w = window_of(t, lon)
    for k in (w, w - 1, w - 2):
        r = canonical_sunrise(k, lon, next_rise)
        if r is not None and r <= t:
            return r if r > t - 2.0 else None
    return None


def next_sunrise_after(sr, lon, next_rise):
    """AC §6.2 / panchanga §7: the next sunrise after sr (None if neither following window has one)."""
    w = window_of(sr, lon)
    for k in (w + 1, w + 2):
        r = canonical_sunrise(k, lon, next_rise)
        if r is not None and r > sr:
            return r
    return None
