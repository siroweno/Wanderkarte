"""Baut data/fluege.json für den Reiseplaner: Flughäfen und direkte Verbindungen in Europa.
Flughäfen: OurAirports (gemeinfrei). Verbindungen: geocanvas-app/typical-flight-routes (ODbL, aus ADSB.lol).
Aufruf: python3 -I fluege.py airports.csv typical-routes.json ziel.json [usual_flights.parquet]
Mit usual_flights.parquet (Shane98c/fc-open, ODbL) kommen Flugnummer, Airline, übliche Abflugzeit und Wochentage dazu."""
import csv, json, sys, collections
ap, rt, ziel = sys.argv[1:4]; uf = sys.argv[4] if len(sys.argv) > 4 else None
DE = {'Munich': 'München', 'Nice': 'Nizza', 'Genova': 'Genua', 'Milan': 'Mailand', 'Rome': 'Rom', 'Vienna': 'Wien', 'Zurich': 'Zürich', 'Geneva': 'Genf', 'Turin': 'Turin', 'Torino': 'Turin', 'Venice': 'Venedig', 'Venezia': 'Venedig', 'Florence': 'Florenz', 'Firenze': 'Florenz', 'Naples': 'Neapel', 'Copenhagen': 'Kopenhagen', 'Lisbon': 'Lissabon', 'Prague': 'Prag', 'Warsaw': 'Warschau', 'Brussels': 'Brüssel', 'Athens': 'Athen', 'Cologne': 'Köln', 'Nuremberg': 'Nürnberg', 'Verona': 'Verona', 'Gothenburg': 'Göteborg', 'Bucharest': 'Bukarest', 'Krakow': 'Krakau', 'Belgrade': 'Belgrad', 'Dusseldorf': 'Düsseldorf'}
NAME = {'AOI': 'Ancona', 'BGY': 'Mailand Bergamo', 'BTS': 'Bratislava', 'OPO': 'Porto', 'RMI': 'Rimini', 'CIA': 'Rom Ciampino', 'FCO': 'Rom Fiumicino', 'RZE': 'Rzeszów', 'KRK': 'Krakau', 'CDG': 'Paris Charles de Gaulle', 'ORY': 'Paris Orly', 'BVA': 'Paris Beauvais', 'PSR': 'Pescara', 'GOA': 'Genua', 'VCE': 'Venedig', 'TSF': 'Venedig Treviso', 'MXP': 'Mailand Malpensa', 'LIN': 'Mailand Linate', 'NAP': 'Neapel', 'FLR': 'Florenz', 'BRU': 'Brüssel', 'CRL': 'Brüssel Charleroi', 'BSL': 'Basel-Mulhouse', 'ATH': 'Athen', 'CLJ': 'Cluj', 'OTP': 'Bukarest', 'OSR': 'Ostrava', 'TLV': 'Tel Aviv', 'CGN': 'Köln/Bonn', 'WMI': 'Warschau Modlin', 'SXB': 'Straßburg', 'VRN': 'Verona', 'LHR': 'London Heathrow', 'LGW': 'London Gatwick', 'STN': 'London Stansted', 'LCY': 'London City', 'LTN': 'London Luton', 'HAU': 'Haugesund', 'TRF': 'Oslo Sandefjord', 'TIA': 'Tirana', 'TSR': 'Timișoara', 'CFU': 'Korfu', 'NOC': 'Knock', 'SCQ': 'Santiago de Compostela', 'LPI': 'Linköping', 'TLN': 'Toulon-Hyères'}
A = {}; I = {}
for r in csv.DictReader(open(ap, encoding='utf-8')):
    if r['type'] not in ('large_airport', 'medium_airport', 'small_airport') or not r['iata_code']: continue
    y, x = float(r['latitude_deg']), float(r['longitude_deg'])
    if not (27 < y < 72 and -32 < x < 45): continue
    ort = r['municipality'].split('(')[0].split('/')[0].split(',')[0].strip(); kurz = r['name']
    for w in ('International', 'Airport', 'Aéroport', 'Flughafen'): kurz = kurz.replace(w, '')
    # Liegt der Flughafen in einem Vorort, sagt sein Name mehr als der Ortsname
    ort = DE.get(ort, ort) if ort and ort.lower() in r['name'].lower() else ' '.join(kurz.split()) or ort
    a = {'i': r['iata_code'], 'n': NAME.get(r['iata_code'], ort), 'v': r['name'], 'y': round(y, 4), 'x': round(x, 4), 'l': r['iso_country']}
    A[a['i']] = a
    for k in (r['ident'], r['icao_code'], r['gps_code']): I.setdefault(k, a['i']) if k else None
P = collections.defaultdict(list); stand = 'ADSB.lol, Auswahl von Tagen aus 2025'
for k in json.load(open(rt))['routes']:
    a, b = (I.get(q) for q in k.split('-'))
    if a and b and a != b: P[a, b]; P[b, a]
if uf:
    import pyarrow.parquet as pq
    T = pq.read_table(uf).to_pylist()
    for f in T:
        a, b = f['from_airport'], f['to_airport']
        if a in A and b in A and a != b: P[a, b].append([f['flight_number'], f['airline'], str(f['departs_local'])[:5], ''.join(map(str, sorted(f['weekdays'])))])
    stand = f"ADSB.lol, beobachtet {min(f['window_start'] for f in T)} bis {max(f['window_end'] for f in T)}"
da = sorted({q for p in P for q in p}); nr = {k: i for i, k in enumerate(da)}
R = collections.defaultdict(list)
for (a, b), f in sorted(P.items()): R[nr[a]].append([nr[b], sorted(f, key=lambda q: q[2])] if f else nr[b])
json.dump({'stand': stand, 'zeiten': bool(uf), 'lizenz': 'ODbL 1.0, enthält Daten von ADSB.lol; Flughäfen: OurAirports', 'a': [[A[k][q] for q in 'invyxl'] for k in da], 'r': [R[i] for i in range(len(da))]}, open(ziel, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(da), 'Flughäfen', len(P), 'Richtungen')
