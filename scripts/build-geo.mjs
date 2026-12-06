// Builds resources/geo/places.json from GeoNames dumps (CC-BY 4.0, https://www.geonames.org/).
// Columns: https://download.geonames.org/export/dump/readme.txt
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const dir = resolve('resources/geo')
const countries = new Map()
for (const line of readFileSync(resolve(dir, 'countryInfo.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue
  const f = line.split('\t')
  countries.set(f[0], f[4])
}
const admin1 = new Map()
for (const line of readFileSync(resolve(dir, 'admin1CodesASCII.txt'), 'utf8').split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  admin1.set(f[0], f[1])
}
const out = []
for (const line of readFileSync(resolve(dir, 'cities15000.txt'), 'utf8').split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  const [, name, ascii, , lat, lon, , , cc, , a1, , , , pop, elev, dem, tz] = f
  out.push({
    n: name,
    a: ascii,
    r: admin1.get(`${cc}.${a1}`) ?? '',
    c: countries.get(cc) ?? cc,
    lat: Number(lat),
    lon: Number(lon),
    tz,
    p: Number(pop),
    e: Number(elev || dem || 0),
  })
}
out.sort((x, y) => y.p - x.p)
writeFileSync(resolve(dir, 'places.json'), JSON.stringify(out))
console.log(`wrote ${out.length} places`)
