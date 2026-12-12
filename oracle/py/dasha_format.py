"""Independent reference implementation of the E14 duration / calendar / countdown formatting (N-version oracle).

Written ONLY from display §9.6.0 - §9.6.4 and docs/spec/dashas.md §1.7 (the TypeScript counterpart is
src/shared/format.ts, which this file does not read).  Pure arithmetic: no ephemeris, no zone lookup
(a zone is passed in as offMs(u), see dashas.zone_offset_fn).

Notation (display §9.6): eps = 1e-6 d; floor toward -inf; float64 evaluated in the order written.
Dates are (y, m, d) tuples, proleptic Gregorian; instants are JD UT floats.
"""

import math

import dashas as d

EPS = 1e-6  # display §9.6: one epsilon, in days
JD_UNIX_EPOCH = d.JD_UNIX_EPOCH
MS_PER_DAY = d.MS_PER_DAY


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.0 Wall time of an instant
# ---------------------------------------------------------------------------------------------------------------------

def instant_ms(jd_ut):
    """§9.6.0: ms = floor((jdUt - 2440587.5) * 86400000 + 0.5) (nearest millisecond)."""
    return int(math.floor((jd_ut - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5))


def wall_parts(jd_ut, off_ms):
    """§9.6.0: (year, month, day, hour, minute, second, millisecond) of the wall time in the zone offMs(u)."""
    ms = instant_ms(jd_ut)
    wall = ms + off_ms(ms)
    day = wall // MS_PER_DAY
    rem = wall - day * MS_PER_DAY
    y, m, dd = d.civil(day)
    return (y, m, dd, rem // 3600000, (rem // 60000) % 60, (rem // 1000) % 60, rem % 1000)


def wall_date(jd_ut, off_ms):
    return wall_parts(jd_ut, off_ms)[:3]


def format_wall(parts, seconds=True):
    y, m, dd, hh, mi, ss, _ms = parts
    s = "%04d-%02d-%02d %02d:%02d" % (y, m, dd, hh, mi)
    return s + (":%02d" % ss) if seconds else s


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.1 Period durations (dasa years); dashas §1.7
# ---------------------------------------------------------------------------------------------------------------------

def ymd_from_years(L, Y):
    """§9.6.1 ymdFromYears(L, Y): {years, months, days, dayFraction}."""
    Lp = L + EPS / Y
    y = math.floor(Lp)
    r = (Lp - y) * 12
    m = math.floor(r)
    f = (r - m) * (Y / 12)
    dd = math.floor(f)
    return {"years": int(y), "months": int(m), "days": int(dd), "dayFraction": f - dd}


def ymd_from_days(D, Y):
    """§9.6.1 ymdFromDays(D, Y) = ymdFromYears(D / Y, Y)."""
    return ymd_from_years(D / Y, Y)


def ghati_pala(day_fraction):
    """dashas §1.7: gh = floor(fd * 60), pa = floor((fd * 60 - gh) * 60) (truncated)."""
    x = day_fraction * 60
    gh = math.floor(x)
    pa = math.floor((x - gh) * 60)
    return int(gh), int(pa)


def format_ymd(y, m, dd, form="compact"):
    """§9.6.1 forms: compact (leading zero units omitted, inner zeros kept) or full."""
    if form not in ("compact", "full"):
        raise ValueError("form must be 'compact' or 'full'")
    if form == "full" or y > 0:
        return "%dy %dm %dd" % (y, m, dd)
    if m > 0:
        return "%dm %dd" % (m, dd)
    return "%dd" % dd


def clock_seconds(E):
    """§9.6.1 / §9.6.3: S = floor((E + eps) * 86400) integer seconds of a non-negative day count."""
    return int(math.floor((E + EPS) * 86400))


def format_subday(E):
    """§9.6.1 under one day: S >= 3600 -> {H}h {MM}m; S >= 60 -> {M}m {SS}s; else {s}s."""
    S = clock_seconds(E)
    H = S // 3600
    M = (S % 3600) // 60
    s = S % 60
    if S >= 3600:
        return "%dh %02dm" % (H, M)
    if S >= 60:
        return "%dm %02ds" % (M, s)
    return "%ds" % s


def format_duration(L, Y, E=None, form="compact"):
    """A dasa duration: nominal length L years (dashas §1.7) with tree year days Y; E = actual elapsed days (periods),
    E = L * Y for a bare length (a balance).  Never '0d' / '0y 0m 0d'."""
    r = ymd_from_years(L, Y)
    if r["years"] == 0 and r["months"] == 0 and r["days"] == 0:
        return format_subday(L * Y if E is None else E)
    return format_ymd(r["years"], r["months"], r["days"], form)


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.2 Calendar differences (java.time LocalDate.until / plusMonths / plusYears)
# ---------------------------------------------------------------------------------------------------------------------

def plus_months(a, k):
    """§9.6.2 plusMonths(a, k): clamp to the last valid day of the month."""
    t = a[0] * 12 + a[1] - 1 + k
    y = t // 12
    m = t % 12 + 1
    return (y, m, min(a[2], d.days_in_month(y, m)))


def plus_years(a, k):
    """java.time LocalDate.plusYears (= plusMonths(a, 12k); 29 Feb -> 28 Feb in common years)."""
    return plus_months(a, 12 * k)


def cal_diff(a, b):
    """§9.6.2 calDiff(a, b) for a <= b -> (years, months, days)."""
    total_months = (b[0] * 12 + b[1] - 1) - (a[0] * 12 + a[1] - 1)
    days = b[2] - a[2]
    if total_months > 0 and days < 0:
        total_months -= 1
        days = d.day_index(*b) - d.day_index(*plus_months(a, total_months))
    return (total_months // 12, total_months % 12, days)


def civil_days(a, b):
    """§9.6.2 civilDays(a, b) = dayIndex(b) - dayIndex(a) (dates)."""
    return d.day_index(*b) - d.day_index(*a)


def calendar_age(birth, date):
    """§9.6.2 calendarAge: calDiff, except a 29 Feb birth on 28 Feb of a common year -> whole years."""
    if birth[1] == 2 and birth[2] == 29 and date[1] == 2 and date[2] == 28 and not d.is_leap(date[0]):
        return (date[0] - birth[0], 0, 0)
    return cal_diff(birth, date)


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.3 Countdowns and time left
# ---------------------------------------------------------------------------------------------------------------------

def countdown_clock(S):
    """§9.6.3 clock: {H}h {MM}m if S >= 3600, {M}m if 60 <= S < 3600, <1m if S < 60 (truncated)."""
    if S >= 3600:
        return "%dh %02dm" % (S // 3600, (S % 3600) // 60)
    if S >= 60:
        return "%dm" % ((S % 3600) // 60)
    return "<1m"


def format_countdown(now, target, off_ms, years_months=False):
    """§9.6.3 formatCountdown(now, target, zone, {yearsMonths}) -> {text, exact}. The table's cases (SCOPE ruling 12):
    under 24 h of elapsed time (S < 86400) the clock form; from 24 h on the civil days (c >= 1 ahead -> "in c d",
    c <= -1 behind -> "-c d ago"), and the clock form when c is 0 or has the other sign."""
    delta = target - now
    S = clock_seconds(abs(delta))
    nd, td = wall_date(now, off_ms), wall_date(target, off_ms)
    c = civil_days(nd, td)
    if delta > 0:
        if S >= 86400 and c >= 1:
            text = "in %d d" % c
            if years_months:
                y, m, _dd = cal_diff(nd, td)
                if y >= 1:
                    text = "in %dy %dm" % (y, m)
        else:
            text = "in " + countdown_clock(S)
    else:
        if S >= 86400 and c <= -1:
            text = "%d d ago" % (-c)
            if years_months:
                y, m, _dd = cal_diff(td, nd)
                if y >= 1:
                    text = "%dy %dm ago" % (y, m)
        else:
            text = countdown_clock(S) + " ago"
    D = S // 86400
    H = (S % 86400) // 3600
    exact = "%dd %dh %02dm %02ds %s" % (D, H, (S % 3600) // 60, S % 60, "from now" if delta > 0 else "ago")
    return {"text": text, "exact": exact}


def format_left(now, end, off_ms):
    """§9.6.3 formatLeft(now, end, zone): None if end <= now; S >= 86400 and the end's date after now's date ->
    compact calDiff(now date, end date); otherwise -> clock (SCOPE ruling 12)."""
    if end <= now:
        return None
    S = clock_seconds(end - now)
    nd, ed = wall_date(now, off_ms), wall_date(end, off_ms)
    if S >= 86400 and d.day_index(*ed) > d.day_index(*nd):
        y, m, dd = cal_diff(nd, ed)
        return format_ymd(y, m, dd, "compact")
    return countdown_clock(S)


# ---------------------------------------------------------------------------------------------------------------------
# §9.6.4 Elapsed share and decimal days
# ---------------------------------------------------------------------------------------------------------------------

def elapsed_fraction(now, start, end):
    """§9.6.4: clamp((now - start) / (end - start), 0, 1); None for a zero-length period."""
    if end == start:
        return None
    return min(1.0, max(0.0, (now - start) / (end - start)))


def _fixed(q, k):
    """Integer q scaled by 10^-k, printed with exactly k decimals (q >= 0)."""
    if k == 0:
        return "%d" % q
    p = 10 ** k
    return "%d.%0*d" % (q // p, k, q % p)


def format_percent(f, k):
    """§9.6.4: floor(100 * f * 10^k + 1e-9) / 10^k with exactly k decimals and '%'."""
    return _fixed(int(math.floor(100 * f * 10 ** k + 1e-9)), k) + "%"


def format_days(D, k=2):
    """§9.6.4 formatDays(D, k) = floor((D + eps) * 10^k) / 10^k with k decimals and ' d'."""
    return _fixed(int(math.floor((D + EPS) * 10 ** k)), k) + " d"
