"""Build step: Inter with tabular figures that leave the hyphen alone.

Inter's `tnum` lookup also swaps the hyphen (and U+2010/U+2011 when the subset carries them) for a
figure-width glyph: 1328 against 942 units, so with body-wide `font-variant-numeric: tabular-nums`
every ISO date sets as “2027 - 08 - 27” and prose reads “Whole - sign”. Between figures Inter's `calt` first turns
the hyphen into `hyphen.case`, which tnum maps to `hyphen.case.tf`, so the patch works on the hyphen's whole
substitution closure: every glyph a non-tnum single substitution can make from it. It removes exactly those
glyphs from every tnum single-substitution subtable and writes the patched face next to the original.
Digits, the colon, the period, the minus sign U+2212 and the figure dash keep their tabular forms.

Usage: python tools/patch-inter.py <src.woff2> <out.woff2>
(needs fontTools + brotli; the prototype used fontTools 4.61.1)
"""
import sys
from fontTools.ttLib import TTFont

HYPHENS = (0x002D, 0x2010, 0x2011)

def patch(src, out):
    f = TTFont(src)
    cmap = f.getBestCmap()
    gsub = f['GSUB'].table
    def singles(indices):
        for li in indices:
            L = gsub.LookupList.Lookup[li]
            for st in L.SubTable:
                st = st.ExtSubTable if L.LookupType == 7 else st
                if getattr(st, 'LookupType', L.LookupType) == 1 and hasattr(st, 'mapping'):
                    yield li, st
    lookups = set()
    for fr in gsub.FeatureList.FeatureRecord:
        if fr.FeatureTag == 'tnum':
            lookups.update(fr.Feature.LookupListIndex)
    if getattr(gsub, 'FeatureVariations', None):
        for rec in gsub.FeatureVariations.FeatureVariationRecord:
            for s in rec.FeatureTableSubstitution.SubstitutionRecord:
                if gsub.FeatureList.FeatureRecord[s.FeatureIndex].FeatureTag == 'tnum':
                    lookups.update(s.Feature.LookupListIndex)
    # the hyphen's substitution closure outside tnum (hyphen -> hyphen.case via calt, and so on)
    drop = {cmap[u] for u in HYPHENS if u in cmap}
    while True:
        more = {st.mapping[g] for li, st in singles(range(len(gsub.LookupList.Lookup))) if li not in lookups for g in drop if g in st.mapping}
        if more <= drop:
            break
        drop |= more
    removed = []
    for li, st in singles(sorted(lookups)):
        for g in sorted(drop):
            if g in st.mapping:
                removed.append(f'{g} -> {st.mapping.pop(g)}')
    f.flavor = 'woff2'
    f.save(out)
    print(out, 'removed:', ', '.join(removed) or 'nothing (no hyphen glyph in this subset)')

if __name__ == '__main__':
    patch(sys.argv[1], sys.argv[2])
