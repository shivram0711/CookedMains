import json
import re
from pathlib import Path

ROOT = Path(r"C:\Users\HP\.gemini\antigravity\scratch\upsc-mains-evaluator")
PLACES_PATH = ROOT / "static" / "data" / "atlas" / "places_atlas.json"
HISTORY_PATH = ROOT / "static" / "data" / "atlas" / "history_sites.json"


def fit_projection(places, scope):
    pts = [p for p in places if p.get("scope") == scope and p.get("xy") and p.get("lat") is not None and p.get("lon") is not None]
    # Simple least squares for x = a*lon + b, y = c*lat + d
    n = len(pts)
    lons = [p["lon"] for p in pts]
    lats = [p["lat"] for p in pts]
    xs = [p["xy"][0] for p in pts]
    ys = [p["xy"][1] for p in pts]

    mean_lon = sum(lons) / n
    mean_x = sum(xs) / n
    a = sum((lons[i] - mean_lon) * (xs[i] - mean_x) for i in range(n)) / sum((lons[i] - mean_lon) ** 2 for i in range(n))
    b = mean_x - a * mean_lon

    mean_lat = sum(lats) / n
    mean_y = sum(ys) / n
    c = sum((lats[i] - mean_lat) * (ys[i] - mean_y) for i in range(n)) / sum((lats[i] - mean_lat) ** 2 for i in range(n))
    d = mean_y - c * mean_lat
    return a, b, c, d


def project(lat, lon, coeffs):
    a, b, c, d = coeffs
    return [round(a * lon + b, 1), round(c * lat + d, 1)]


NEW_PLACES = [
    {
        "id": "kopra_jalashay_ramsar",
        "name": "Kopra Jalashay (Chhattisgarh's 1st Ramsar)",
        "scope": "india",
        "layer": "ramsar",
        "region": "Chhattisgarh",
        "states": ["Chhattisgarh"],
        "lat": 22.08,
        "lon": 82.06,
        "source": "MoEFCC / PIB 2025",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 3 (Mahanadi Basin)",
        "pyq_ids": [],
        "pyq_years": [],
        "ca_ids": ["ca-pib-2026-10-038"],
        "news_months": ["October 2026"],
        "tested_dims": ["First State Ramsar", "Mahanadi Basin", "Waterbirds"],
        "dimensions": [
            {"key": "Status Milestone", "icon": "🦆", "tone": "emerald", "text": "Designated as Chhattisgarh's FIRST Ramsar Wetland of International Importance (2025 expansion), located near Bilaspur."},
            {"key": "Drainage Link", "icon": "🌊", "tone": "sky", "text": "Man-made reservoir situated in the upper catchment of the Hasdeo/Arpa–Seonath sub-basin of the Mahanadi River."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "UPSC frequently tests 'first Ramsar site of a State' (like Kopra in Chhattisgarh and Glaw Lake in Arunachal Pradesh) + natural vs. man-made reservoir distinction."}
        ],
        "facts": [
            "Chhattisgarh's first Ramsar Site (near Bilaspur, Mahanadi drainage basin).",
            "Hosts over 60 migratory and resident waterbird species including Egyptian Vulture and Greater Spotted Eagle."
        ]
    },
    {
        "id": "gogabil_gokul_bihar_ramsar",
        "name": "Gogabil Lake & Gokul Jalashay (Bihar Ramsar)",
        "scope": "india",
        "layer": "ramsar",
        "region": "Bihar",
        "states": ["Bihar"],
        "lat": 25.37,
        "lon": 87.68,
        "source": "MoEFCC / PIB 2025",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 3 (Ganga Plains)",
        "pyq_ids": ["2022-q011"],
        "pyq_years": [2022],
        "ca_ids": ["ca-pib-2026-10-038"],
        "news_months": ["October 2026"],
        "tested_dims": ["Oxbow / Floodplain", "Mahananda–Ganga", "Community Reserve"],
        "dimensions": [
            {"key": "Wetland Origin", "icon": "🌊", "tone": "sky", "text": "Gogabil Lake (Katihar) is Bihar's first Community Reserve & an oxbow lake formed by the Mahananda and Kankhar rivers north of the Ganga; Gokul Jalashay (Buxar) is a Ganga floodplain oxbow."},
            {"key": "Bihar Ramsar Cluster", "icon": "🦆", "tone": "emerald", "text": "Together with Kabar Taal (Begusarai), Nagi, Nakti, and Udaipur Jheel, Bihar expanded its Ramsar footprint significantly in 2024–2025."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "Do not confuse Gogabil (Katihar, Mahananda–Ganga doab) with Kabar Taal (Begusarai, Burhi Gandak)."}
        ],
        "facts": [
            "Gogabil Lake (Katihar) is an oxbow lake between Mahananda and Ganga rivers; Bihar's first Community Reserve.",
            "Gokul Jalashay (Buxar) and Udaipur Jheel (West Champaran) joined India's Ramsar network in 2025."
        ]
    },
    {
        "id": "shekha_jheel_ramsar",
        "name": "Shekha Jheel (99th Ramsar Site, Aligarh)",
        "scope": "india",
        "layer": "ramsar",
        "region": "Uttar Pradesh",
        "states": ["Uttar Pradesh"],
        "lat": 27.86,
        "lon": 78.22,
        "source": "MoEFCC / PIB 2026",
        "ncert": "NCERT Class XII Biology, Ch. 13 (Biodiversity & Conservation)",
        "pyq_ids": [],
        "pyq_years": [],
        "ca_ids": ["ca-pib-2026-10-038"],
        "news_months": ["June 2026", "October 2026"],
        "tested_dims": ["Upper Ganga Canal", "99th Ramsar", "Central Asian Flyway"],
        "dimensions": [
            {"key": "Ramsar Milestone", "icon": "🦆", "tone": "emerald", "text": "India's 99th Ramsar Site (Aligarh, Uttar Pradesh), a freshwater marsh fed by the Upper Ganga Canal along the Central Asian Flyway."},
            {"key": "UP Wetland Rank", "icon": "📍", "tone": "sky", "text": "With Shekha Jheel, Surha Tal (100th), and Sauj Jheel (103rd), Uttar Pradesh reached 14 Ramsar sites (2nd highest after Tamil Nadu's 20)."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "99th = Shekha Jheel (UP), 100th = Surha Tal (UP), 101st = Glaw Lake (Arunachal), 102nd = Sukhna (Chandigarh), 103rd = Sauj Jheel (UP)."}
        ],
        "facts": [
            "India's 99th Ramsar Site located in Aligarh (Uttar Pradesh), fed by Upper Ganga Canal seepage.",
            "Important wintering habitat for Sarus Crane, Painted Stork, and Black-necked Stork."
        ]
    },
    {
        "id": "borjuli_bhs_assam",
        "name": "Borjuli Wetland (Assam Biodiversity Heritage)",
        "scope": "india",
        "layer": "parks",
        "region": "Assam",
        "states": ["Assam"],
        "lat": 26.82,
        "lon": 92.81,
        "source": "Assam State Biodiversity Board / PIB 2026",
        "ncert": "Biological Diversity Act 2002 (Sec 37 - BHS)",
        "pyq_ids": [],
        "pyq_years": [],
        "ca_ids": ["ca-2026-07-012"],
        "news_months": ["July 2026"],
        "tested_dims": ["Biological Diversity Act Sec 37", "Sonitpur Beel", "BHS vs Ramsar"],
        "dimensions": [
            {"key": "Legal Framework", "icon": "📜", "tone": "teal", "text": "Notified as a Biodiversity Heritage Site (BHS) under Section 37 of the Biological Diversity Act, 2002 by the State Government in consultation with local bodies."},
            {"key": "Geography & Ecology", "icon": "🌿", "tone": "emerald", "text": "Located in Sonitpur district (north bank of Brahmaputra near Nameri/Orang corridor), hosting threatened wetland flora and migratory avifauna."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "BHS is notified by the State Government under Biological Diversity Act 2002 (NOT Wildlife Protection Act 1972)."}
        ],
        "facts": [
            "Declared Biodiversity Heritage Site in Assam (Sonitpur district) in 2026.",
            "Notified under Section 37 of Biological Diversity Act, 2002 (not WPA 1972)."
        ]
    },
    {
        "id": "buxa_tiger_reserve",
        "name": "Buxa Tiger Reserve (Dooars Corridor)",
        "scope": "india",
        "layer": "parks",
        "region": "West Bengal",
        "states": ["West Bengal"],
        "lat": 26.65,
        "lon": 89.58,
        "source": "NTCA / PIB Oct 2026",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 5 (Natural Vegetation)",
        "pyq_ids": ["2019-q048"],
        "pyq_years": [2019],
        "ca_ids": ["ca-2026-10-002"],
        "news_months": ["October 2026"],
        "tested_dims": ["Tiger Translocation", "Bhutan Border", "Sankosh–Raidak"],
        "dimensions": [
            {"key": "2026 Conservation News", "icon": "🐯", "tone": "emerald", "text": "In Oct 2026, a female Royal Bengal Tiger was translocated to Buxa TR (Alipurduar, WB) to revive its breeding tiger population."},
            {"key": "Transboundary Corridor", "icon": "🗺️", "tone": "sky", "text": "Contiguous with Phibsoo Wildlife Sanctuary (Bhutan) and Manas TR (Assam) via the Dooars forest belt; drained by Sankosh and Raidak rivers."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "Located in northern West Bengal (Eastern Dooars, Sinchula Hills), NOT Sundarbans delta."}
        ],
        "facts": [
            "Located in Alipurduar district of northern West Bengal along the Bhutan border (Sinchula Hills).",
            "Drained by Sankosh and Raidak rivers; saw tiger translocation revival in October 2026."
        ]
    },
    {
        "id": "kamarajar_port_ennore",
        "name": "Kamarajar Port (Ennore, TN)",
        "scope": "india",
        "layer": "ports_minerals",
        "region": "Tamil Nadu",
        "states": ["Tamil Nadu"],
        "lat": 13.26,
        "lon": 80.33,
        "source": "MoPSW / PIB Nov 2026",
        "ncert": "NCERT Class XII India: People & Economy, Ch. 11 (International Trade)",
        "pyq_ids": ["2023-q076"],
        "pyq_years": [2023],
        "ca_ids": ["ca-2026-07-014", "ca-pib-2026-11-016"],
        "news_months": ["July 2026", "November 2026"],
        "tested_dims": ["Corporatized Major Port", "2nd Container Terminal", "East Coast"],
        "dimensions": [
            {"key": "Unique Governance", "icon": "⚓", "tone": "sky", "text": "India's ONLY Major Port registered as a company (Companies Act, 1956/2013) rather than a Port Trust/Authority; subsidiary of Chennai Port Authority."},
            {"key": "2026 Cabinet Approval", "icon": "📰", "tone": "emerald", "text": "CCEA approved a Second Container Terminal (Nov 2026 PIB) to decongest Chennai–Ennore maritime trade and support EV/auto exports."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "UPSC PYQ angle: Kamarajar Port is India's first corporatized major port (NOT Mundra, which is a non-major/private port under Gujarat Maritime Board)."}
        ],
        "facts": [
            "India's only corporatized Major Port, located ~24 km north of Chennai on the Coromandel Coast.",
            "Approved for a Second Container Terminal by CCEA in November 2026."
        ]
    },
    {
        "id": "seshachalam_red_sanders",
        "name": "Seshachalam Hills & Red Sanders Reserve",
        "scope": "india",
        "layer": "parks",
        "region": "Andhra Pradesh",
        "states": ["Andhra Pradesh"],
        "lat": 13.72,
        "lon": 79.35,
        "source": "DRI / PIB Nov 2026",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 5",
        "pyq_ids": ["2016-q021"],
        "pyq_years": [2016],
        "ca_ids": ["ca-pib-2026-11-007"],
        "news_months": ["November 2026"],
        "tested_dims": ["Endemic Red Sanders", "Biosphere Reserve", "CITES Appendix II"],
        "dimensions": [
            {"key": "Endemism & IUCN", "icon": "🌳", "tone": "emerald", "text": "Pterocarpus santalinus (Red Sanders) is strictly endemic to the Seshachalam–Palakonda–Velikonda hill ranges of southern Eastern Ghats (Andhra Pradesh); IUCN Endangered & CITES Appendix II."},
            {"key": "2026 Enforcement", "icon": "🚨", "tone": "amber", "text": "DRI seized 12.87 tonnes of smuggled Red Sanders at Chennai Port (Nov 2026 PIB), spotlighting Eastern Ghats conservation."},
            {"key": "UPSC PYQ Trap", "icon": "⚠️", "tone": "sky", "text": "UPSC tested Red Sanders endemism to Southern Eastern Ghats (Penna–Palar belt) and its tropical dry deciduous habitat."}
        ],
        "facts": [
            "Seshachalam Hills (Tirupati–Kadapa, AP) is Andhra Pradesh's first Biosphere Reserve.",
            "Natural habitat of endemic Red Sanders (Pterocarpus santalinus), IUCN Endangered & CITES Appendix II."
        ]
    },
    {
        "id": "trishuli_river_gandak",
        "name": "Trishuli River (Gandak / Narayani Tributary)",
        "scope": "india",
        "layer": "rivers",
        "region": "Nepal / Bihar",
        "states": ["Bihar"],
        "lat": 27.85,
        "lon": 85.12,
        "source": "CA Dossier Sep 2026",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 3",
        "pyq_ids": ["2021-q035"],
        "pyq_years": [2021],
        "ca_ids": ["ca-2026-09-004"],
        "news_months": ["September 2026"],
        "tested_dims": ["Langtang Himal", "Gandak Tributary", "Ganga Left Bank"],
        "dimensions": [
            {"key": "Origin & Confluence", "icon": "🌊", "tone": "sky", "text": "Originates in Tibet/Langtang Himal (Gosainkunda) and joins the Kali Gandaki at Devghat (Nepal) to form the Narayani / Gandak River entering Bihar near Valmiki TR."},
            {"key": "2026 News Trigger", "icon": "📰", "tone": "emerald", "text": "Featured in Sep 2026 news for transboundary Himalayan landslide/flood events along Nepal's hydropower corridor."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "Trishuli feeds the Gandak (left-bank Ganga tributary), NOT the Kosi or Ghaghara."}
        ],
        "facts": [
            "Major transboundary tributary of the Narayani (Gandak) River originating in Langtang Himal.",
            "Meets Kali Gandaki at Devghat before entering India near Valmiki Tiger Reserve (Bihar)."
        ]
    },
    {
        "id": "lipulekh_pass_trijunction",
        "name": "Lipulekh Pass (India–Nepal–China Trijunction)",
        "scope": "india",
        "layer": "passes",
        "region": "Uttarakhand",
        "states": ["Uttarakhand"],
        "lat": 30.23,
        "lon": 81.01,
        "source": "MEA / CA Sep 2026",
        "ncert": "NCERT Class XI India: Physical Environment, Ch. 2",
        "pyq_ids": ["2017-q012"],
        "pyq_years": [2017],
        "ca_ids": ["ca-2026-09-010"],
        "news_months": ["September 2026"],
        "tested_dims": ["Byans Valley", "Kailash Mansarovar", "Trijunction"],
        "dimensions": [
            {"key": "Strategic Geography", "icon": "🏔️", "tone": "sky", "text": "High Himalayan pass (~5,334 m) in Pithoragarh district (Byans Valley, Uttarakhand) at the India–Nepal–China trijunction near Kalapani and Limpiyadhura."},
            {"key": "Pilgrimage & Trade", "icon": "🛣️", "tone": "emerald", "text": "Traditional border trade and Kailash–Mansarovar Yatra route connecting Kumaon to Taklakot (Purang) in Tibet."},
            {"key": "West-to-East Pass Order", "icon": "⚠️", "tone": "amber", "text": "Uttarakhand passes W→E: Mana → Niti → Kungri Bingri → Darma → Lipulekh (before entering Nepal)."}
        ],
        "facts": [
            "Located in Pithoragarh district (Uttarakhand) at the India–Nepal–China trijunction.",
            "Gateway for the Kailash Mansarovar Yatra and border trade with Taklakot (Tibet)."
        ]
    },
    {
        "id": "gerd_blue_nile_ethiopia",
        "name": "GERD Dam & Blue Nile (Lake Tana, Ethiopia)",
        "scope": "world",
        "layer": "news_regions",
        "region": "Horn of Africa",
        "states": ["Ethiopia", "Sudan", "Egypt"],
        "lat": 11.21,
        "lon": 35.09,
        "source": "IR / Geography Dossier 2025–26",
        "ncert": "NCERT Class XI Fundamentals of Physical Geography",
        "pyq_ids": ["2023-q085"],
        "pyq_years": [2023],
        "ca_ids": [],
        "news_months": ["August 2026"],
        "tested_dims": ["Blue vs White Nile", "Khartoum Confluence", "Hydropolitics"],
        "dimensions": [
            {"key": "River Confluence", "icon": "🌊", "tone": "sky", "text": "Blue Nile originates at Lake Tana (Ethiopian Highlands) and meets the White Nile (from Lake Victoria) at Khartoum (Sudan) to form the main Nile."},
            {"key": "Geopolitical Flashpoint", "icon": "⚡", "tone": "amber", "text": "Grand Ethiopian Renaissance Dam (GERD) in Benishangul-Gumuz is Africa's largest hydroelectric dam, driving ongoing Nile water-sharing disputes among Ethiopia, Sudan, and Egypt."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "teal", "text": "Blue Nile supplies ~85% of Nile floodwaters (origin: Lake Tana, Ethiopia), whereas White Nile originates at Lake Victoria."}
        ],
        "facts": [
            "Grand Ethiopian Renaissance Dam (GERD) is built on the Blue Nile (Abay) near the Sudan border.",
            "Blue Nile (Lake Tana) + White Nile (Lake Victoria) converge at Khartoum, Sudan."
        ]
    },
    {
        "id": "drc_zambia_copperbelt_lobito",
        "name": "DRC–Zambia Copperbelt & Lobito Corridor",
        "scope": "world",
        "layer": "news_regions",
        "region": "Central / Southern Africa",
        "states": ["DR Congo", "Zambia", "Angola"],
        "lat": -11.66,
        "lon": 27.48,
        "source": "Critical Minerals / IMEC-Africa 2025–26",
        "ncert": "NCERT Class XII Fundamentals of Human Geography (Minerals)",
        "pyq_ids": ["2023-q088"],
        "pyq_years": [2023],
        "ca_ids": ["ca-2026-07-001"],
        "news_months": ["July 2026"],
        "tested_dims": ["70% Global Cobalt", "Katanga Copperbelt", "Lobito Atlantic Rail"],
        "dimensions": [
            {"key": "Critical Minerals Hub", "icon": "🔋", "tone": "emerald", "text": "Katanga (DR Congo) & Zambian Copperbelt produce >70% of global Cobalt and major Copper reserves crucial for EV batteries."},
            {"key": "Lobito Rail Corridor", "icon": "🚂", "tone": "sky", "text": "US–EU backed Lobito Corridor links Kolwezi (DRC) and Zambia to the Atlantic port of Lobito (Angola), bypassing eastern chokepoints."},
            {"key": "UPSC PYQ Link", "icon": "⚠️", "tone": "amber", "text": "UPSC Prelims 2023 directly tested DR Congo's dominance in global Cobalt supply (asked alongside Lithium Triangle)."}
        ],
        "facts": [
            "Katanga–Zambia Copperbelt holds >70% of the world's Cobalt production (DR Congo).",
            "Lobito Corridor connects DRC/Zambia mineral belt directly to Angola's Atlantic coast."
        ]
    },
    {
        "id": "senkaku_diaoyu_east_china_sea",
        "name": "Senkaku / Diaoyu Islands & Okinawa Trough",
        "scope": "world",
        "layer": "news_regions",
        "region": "East China Sea",
        "states": ["Japan", "China", "Taiwan"],
        "lat": 25.75,
        "lon": 123.47,
        "source": "Indo-Pacific Maritime Dossier 2025–26",
        "ncert": "World Regional Geography (East Asia)",
        "pyq_ids": ["2022-q029"],
        "pyq_years": [2022],
        "ca_ids": [],
        "news_months": ["September 2026"],
        "tested_dims": ["East China Sea", "Administered by Japan", "First Island Chain"],
        "dimensions": [
            {"key": "Sovereignty & Control", "icon": "🏝️", "tone": "sky", "text": "Uninhabited archipelago in the East China Sea northeast of Taiwan; currently administered by Japan (as part of Okinawa Prefecture), claimed by China (Diaoyu) and Taiwan (Diaoyutai)."},
            {"key": "Strategic Setting", "icon": "🧭", "tone": "emerald", "text": "Lies west of the Okinawa Trough along the First Island Chain, near rich hydrocarbon reserves and busy sea lanes."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "Senkaku/Diaoyu is in the EAST China Sea (Japan–China), whereas Scarborough Shoal & Spratly Islands are in the SOUTH China Sea."}
        ],
        "facts": [
            "Disputed uninhabited islands in the East China Sea administered by Japan and claimed by China/Taiwan.",
            "Distinguish from South China Sea disputes (Spratly, Paracel, Scarborough Shoal)."
        ]
    },
    {
        "id": "gaza_philadelphi_netzarim",
        "name": "Gaza Strip (Philadelphi & Netzarim Corridors)",
        "scope": "world",
        "layer": "news_regions",
        "region": "West Asia",
        "states": ["Palestine", "Egypt", "Israel"],
        "lat": 31.35,
        "lon": 34.31,
        "source": "MEA / West Asia Dossier 2025–26",
        "ncert": "World Political Geography (Levant)",
        "pyq_ids": ["2024-q015"],
        "pyq_years": [2024],
        "ca_ids": [],
        "news_months": ["August 2026"],
        "tested_dims": ["Philadelphi = Egypt Border", "Rafah Crossing", "Mediterranean Coast"],
        "dimensions": [
            {"key": "Key Corridors", "icon": "🗺️", "tone": "sky", "text": "Philadelphi Corridor is the ~14 km buffer strip along the Gaza–Egypt border (including Rafah Crossing); Netzarim Corridor bisects northern and southern Gaza."},
            {"key": "Border Geometry", "icon": "📍", "tone": "emerald", "text": "Gaza Strip borders the Mediterranean Sea (west), Israel (north & east), and Egypt's Sinai Peninsula (southwest)."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "West Bank borders Jordan & the Dead Sea (landlocked), whereas Gaza borders Egypt & the Mediterranean Sea."}
        ],
        "facts": [
            "Philadelphi Corridor runs along the Gaza–Egypt border (Rafah); Netzarim Corridor bisects Gaza E–W.",
            "Gaza borders the Mediterranean Sea, Israel, and Egypt (NOT Jordan or the Dead Sea)."
        ]
    },
    {
        "id": "kursk_dnieper_ukraine_russia",
        "name": "Kursk, Donbas & Dnieper River Basin",
        "scope": "world",
        "layer": "news_regions",
        "region": "Eastern Europe",
        "states": ["Russia", "Ukraine"],
        "lat": 48.50,
        "lon": 35.05,
        "source": "Europe Geopolitics Dossier 2025–26",
        "ncert": "World Regional Geography (Black Sea Basin)",
        "pyq_ids": ["2023-q087"],
        "pyq_years": [2023],
        "ca_ids": ["ca-2026-10-006"],
        "news_months": ["October 2026"],
        "tested_dims": ["Dnieper → Black Sea", "Zaporizhzhia", "Donbas Coal Belt"],
        "dimensions": [
            {"key": "Drainage & Geography", "icon": "🌊", "tone": "sky", "text": "The Dnieper (Dnipro) River flows from Russia through Belarus and Ukraine (Kyiv, Dnipro, Zaporizhzhia, Kherson) into the Black Sea."},
            {"key": "Regions in News", "icon": "📰", "tone": "emerald", "text": "Kursk Oblast (western Russia bordering Sumy, Ukraine) and the Donbas industrial belt (Donetsk–Luhansk) remained focal points in 2025–26."},
            {"key": "Examiner Trap", "icon": "⚠️", "tone": "amber", "text": "Dnieper & Don empty into the Black Sea / Sea of Azov, whereas the Volga empties into the landlocked Caspian Sea."}
        ],
        "facts": [
            "Dnieper River flows through Russia, Belarus, and Ukraine into the Black Sea.",
            "Donbas (Donetsk–Luhansk) and Kursk borderlands are key Eastern European regions in news."
        ]
    }
]


LAYER_CORE_BASE = {
    "rivers": 16,
    "chokepoints": 17,
    "parks": 14,
    "ramsar": 15,
    "ports_minerals": 15,
    "news_regions": 14,
    "peaks": 12,
    "passes": 13,
    "seas_lakes": 16,
    "currents": 14,
    "ivc": 16,
    "buddhist_jain": 15,
    "temples": 14,
    "ashoka": 15,
    "mahajanapadas": 12,
    "factories": 13,
    "freedom": 15,
}


HISTORY_LAYERS = {"ivc", "buddhist_jain", "temples", "ashoka", "mahajanapadas", "factories", "freedom"}


def compute_exam_probability(place):
    pyq_ids = place.get("pyq_ids") or []
    pyq_years = set(place.get("pyq_years") or [])
    for pid in pyq_ids:
        m = re.match(r"^(20\d{2})-", str(pid))
        if m:
            pyq_years.add(int(m.group(1)))

    layer = place.get("layer", "parks")
    is_history = layer in HISTORY_LAYERS
    max_pyq = 45 if is_history else 35
    max_ca = 15 if is_history else 35
    max_core = 30 if is_history else 20
    max_cycle = 10

    # 1. PYQ Recurrence & Recency
    if not pyq_ids and not pyq_years:
        pyq_pts = 0
    else:
        weighted = 0.0
        for yr in pyq_years:
            if yr >= 2023:
                weighted += 7.5 if is_history else 5.5
            elif yr >= 2018:
                weighted += 5.5 if is_history else 4.0
            else:
                weighted += 4.0 if is_history else 2.8
        extra_qs = max(0, len(pyq_ids) - len(pyq_years))
        pyq_pts = min(max_pyq, round(weighted + extra_qs * (3.0 if is_history else 2.0)))

    # 2. 2025-2026 Current Affairs & Govt Magazine Trigger
    ca_ids = place.get("ca_ids") or []
    months = place.get("news_months") or []
    ca_pts = min(20, len(ca_ids) * 5) + min(15, len(months) * 4)
    src_text = (place.get("source", "") + " " + place.get("name", "")).lower()
    if any(tag in src_text for tag in ["2025", "2026", "57th", "58th", "99th", "100th", "101st", "102nd", "103rd"]):
        ca_pts = max(ca_pts, 12 if is_history else 16)
    ca_pts = min(max_ca, ca_pts)

    # 3. UPSC Syllabus Core & Multi-Dimensionality
    base_core = LAYER_CORE_BASE.get(layer, 12) + (8 if is_history else 0)
    dims_count = len(place.get("dimensions") or [])
    tested_count = len(place.get("tested_dims") or [])
    depth_bonus = min(6 if is_history else 4, (1 if dims_count >= 3 else 0) + (1 if dims_count >= 4 else 0) + (1 if tested_count >= 3 else 0) + (1 if place.get("ncert") else 0))
    core_pts = min(max_core, base_core + depth_bonus)

    # 4. 2026-27 Exam Cycle Pattern Weight
    cycle_pts = 2
    if any(y >= 2024 for y in pyq_years):
        cycle_pts += 3
    elif any(2020 <= y <= 2023 for y in pyq_years):
        cycle_pts += 4
    if ca_ids or months:
        cycle_pts += 4
    if any(k in src_text for k in ["unesco", "montreux", "critical", "trijunction", "strait", "corridor"]):
        cycle_pts += 1
    cycle_pts = min(max_cycle, cycle_pts)

    total = max(32, min(92, pyq_pts + ca_pts + core_pts + cycle_pts))

    if total >= 78:
        tier = "Very High Yield"
    elif total >= 62:
        tier = "High Yield"
    elif total >= 46:
        tier = "Moderate Yield"
    else:
        tier = "Foundational Static"

    parts = []
    if pyq_years:
        latest_y = max(pyq_years)
        parts.append(f"{len(pyq_ids) or len(pyq_years)} UPSC PYQ(s) (latest {latest_y})")
    else:
        parts.append("0 direct PYQs (2011–26)")

    if ca_ids or months:
        parts.append(f"{len(ca_ids)} CA MCQ(s) · {len(months)} 2026 dossier month(s)")
    elif any(tag in src_text for tag in ["2025", "2026", "57th", "58th", "99th", "100th", "101st", "102nd", "103rd"]):
        parts.append("2025–26 official PIB/MoEFCC update")
    else:
        parts.append("Static NCERT/Atlas core")

    old_ep = place.get("exam_probability")
    tested_dims = place.get("tested_dims") or (old_ep.get("tested_dims", []) if isinstance(old_ep, dict) else [])

    return {
        "score": total,
        "tier": tier,
        "breakdown": {
            "pyq": pyq_pts,
            "ca": ca_pts,
            "core": core_pts,
            "cycle": cycle_pts,
        },
        "max_breakdown": {
            "pyq": max_pyq,
            "ca": max_ca,
            "core": max_core,
            "cycle": max_cycle,
        },
        "tested_dims": tested_dims,
        "reason": " • ".join(parts),
    }


def main():
    places_data = json.loads(PLACES_PATH.read_text(encoding="utf-8"))
    places = places_data["places"]

    india_coeffs = fit_projection(places, "india")
    world_coeffs = fit_projection(places, "world")

    existing_ids = {p["id"] for p in places}
    added = 0
    for np_item in NEW_PLACES:
        if np_item["id"] in existing_ids:
            continue
        coeffs = india_coeffs if np_item["scope"] == "india" else world_coeffs
        np_item["xy"] = project(np_item["lat"], np_item["lon"], coeffs)
        places.append(np_item)
        existing_ids.add(np_item["id"])
        added += 1

    # Also ensure known late-2026 CA links are attached to existing places
    extra_ca_links = {
        "ratapani": ("October 2026", "ca-pib-2026-10-038"),
        "madhav": ("January 2026", "ca-2026-01-005"),
        "glaw": ("August 2026", "ca-2026-08-001"),
        "sukhna": ("October 2026", "ca-2026-10-001"),
        "karlapat": ("July 2026", "ca-2026-07-015"),
        "great_nicobar": ("October 2026", "ca-pib-2026-10-032"),
        "brahmaputra": ("October 2026", "ca-pib-2026-10-035"),
        "teesta": ("July 2026", "ca-2026-07-013"),
    }
    for p in places:
        pid_low = p["id"].lower()
        for key, (mo, cid) in extra_ca_links.items():
            if key in pid_low:
                if cid not in p.setdefault("ca_ids", []):
                    p["ca_ids"].append(cid)
                if mo not in p.setdefault("news_months", []):
                    p["news_months"].append(mo)

    # Recalibrate ALL places in places_atlas.json
    for p in places:
        p["exam_probability"] = compute_exam_probability(p)

    PLACES_PATH.write_text(json.dumps(places_data, ensure_ascii=False, indent=2), encoding="utf-8")

    # Recalibrate ALL places in history_sites.json
    hist_data = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
    for h in hist_data["places"]:
        h["exam_probability"] = compute_exam_probability(h)
    HISTORY_PATH.write_text(json.dumps(hist_data, ensure_ascii=False, indent=2), encoding="utf-8")

    scores = [p["exam_probability"]["score"] for p in places]
    h_scores = [h["exam_probability"]["score"] for h in hist_data["places"]]
    print(f"Added {added} new places. Total places_atlas: {len(places)} (score {min(scores)}..{max(scores)}).")
    print(f"Total history_sites: {len(hist_data['places'])} (score {min(h_scores)}..{max(h_scores)}).")


if __name__ == "__main__":
    main()
