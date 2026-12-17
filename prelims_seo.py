"""
prelims_seo.py
High-Performance Dynamic SEO Page Renderer for UPSC Prelims
Pre-renders semantic HTML with Schema.org Quiz structured data for subject hubs and year archives.
"""

import os
import re
import json
import html
from typing import Dict, List, Optional, Any

BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, "static", "data", "prelims_pyqs.json")

# Subject mapping dictionary: slug -> metadata
SUBJECT_META = {
    "polity": {
        "name": "Polity & Governance",
        "title": "UPSC Prelims Polity PYQ Topic-Wise & Year-Wise (Last 10–16 Years PDF) | CookedMains",
        "description": "Practice 300+ UPSC Prelims Polity PYQs topic-wise and year-wise (last 10–16 years: 2011–2026) with official answer keys, PYQ analysis, Laxmikanth references & free PDF download.",
        "keywords": "upsc prelims polity pyq topic wise pdf, upsc prelims polity pyq pdf free download, polity pyq upsc prelims year wise, polity pyq upsc prelims 2026, polity pyq upsc prelims last 10 years pdf, upsc prelims polity pyq analysis, upsc prelims polity pyqs",
        "icon": "🏛️",
        "badge": "15–20 Qs / Year",
        "color": "amber",
        "slug": "polity",
        "match_keys": ["Polity & Governance", "Polity"],
        "syllabus_pillars": [
            {"name": "Fundamental Rights, DPSP & Preamble", "share": "~25–30%", "focus": "Articles 12–51A, Basic Structure doctrine, writs, constitutional morality & amendments"},
            {"name": "Parliament, Executive & Legislation", "share": "~30–35%", "focus": "Money vs Financial bills, Parliamentary committees, President/Governor powers, Speaker & anti-defection"},
            {"name": "Judiciary, Federalism & Emergency", "share": "~20–25%", "focus": "Supreme Court & High Court jurisdictions, Centre-State relations, Schedule 7 & Article 356"},
            {"name": "Constitutional Bodies & Panchayati Raj", "share": "~15–20%", "focus": "ECI, CAG, Finance Commission, UPSC, 73rd/74th Amendments & Fifth/Sixth Schedules"}
        ],
        "faqs": [
            {
                "q": "How many Polity questions come in UPSC Prelims every year?",
                "a": "Indian Polity & Governance consistently contributes 15 to 20 questions per year in UPSC Prelims GS Paper 1 (30 to 40 marks), making it the most reliable high-accuracy scoring pillar."
            },
            {
                "q": "What does UPSC Prelims Polity PYQ analysis (last 10–16 years) show?",
                "a": "Recent Polity PYQs test exact constitutional provisions vs conventions (e.g., whether a rule is mentioned in the Constitution or a Parliamentary statute), Governor/Speaker discretionary powers, writ jurisdictions, and Fundamental Rights exceptions."
            },
            {
                "q": "What are the most important topics in Polity for UPSC Prelims?",
                "a": "High-yield topics include: Fundamental Rights (Articles 14–32), Parliament procedures & bills, President & Governor powers, Supreme Court jurisdictions, Constitutional Amendments, Anti-Defection (10th Schedule), and Panchayati Raj (73rd Amendment)."
            },
            {
                "q": "How to prepare Indian Polity for UPSC Prelims?",
                "a": "Pair M. Laxmikanth's Indian Polity and NCERT Class 11 (Indian Constitution at Work) with topic-wise and year-wise UPSC Prelims Polity PYQs from the last 10–16 years to master subtle Constitutional wording traps."
            },
            {
                "q": "Where can I get UPSC Prelims Polity PYQ topic-wise and last 10 years PDF free download?",
                "a": "All 2011–2026 Polity PYQs are solved topic-wise and year-wise right on this page with official UPSC answer keys—click 'Save Topic-Wise PDF (With Answers)' above for a free printable PDF."
            }
        ]
    },
    "economy": {
        "name": "Economy & Banking",
        "title": "UPSC Prelims Economy PYQs Topic-Wise PDF & Answers (2011–2026) | CookedMains",
        "description": "Practice & download topic-wise UPSC Prelims Economy PYQs (16 years & last 10 years, 2011–2026) with official UPSC answers, explanations & free PDF export. 312 solved questions.",
        "keywords": "upsc prelims economy pyqs pdf, upsc prelims economy pyqs pdf download, upsc prelims economy pyqs with answers, economy pyq upsc prelims 2026, economy pyq upsc prelims topic wise, topic wise economy upsc prelims questions pdf, economy pyq upsc prelims 10 years, upsc prelims economy pyqs pdf free download",
        "icon": "📈",
        "badge": "15–22 Qs / Year",
        "color": "emerald",
        "slug": "economy",
        "match_keys": ["Economy", "Economy & Banking"],
        "syllabus_pillars": [
            {"name": "Monetary Policy, RBI & Inflation", "share": "~25–30%", "focus": "Repo/Reverse Repo, CRR, SLR, MPC, CPI vs WPI, CBDC, liquidity tools, and inflation targeting"},
            {"name": "Banking, NBFCs & Capital Markets", "share": "~20–25%", "focus": "NPAs, Basel norms, G-Secs, T-Bills, SEBI, bond yields, digital payments, and financial inclusion"},
            {"name": "Fiscal Policy, Budget & Taxation", "share": "~20%", "focus": "FRBM Act, fiscal/primary/revenue deficit, GST, Finance Commission, disinvestment, and subsidies"},
            {"name": "External Sector, BoP & Global Bodies", "share": "~15–20%", "focus": "Current & Capital Account, NEER/REER, FDI vs FPI, Forex reserves, IMF SDRs, WTO & trade"}
        ],
        "faqs": [
            {
                "q": "In which paper is Economics in UPSC?",
                "a": "In UPSC Prelims, Indian Economy and Banking are tested in General Studies Paper-I (GS-1). In UPSC Mains, Indian Economy, agriculture, budgeting, and infrastructure are covered under General Studies Paper-III (GS-3)."
            },
            {
                "q": "How many questions from economy are in UPSC prelims?",
                "a": "On average, 15 to 22 questions (30 to 44 marks) are asked from Economy & Banking every year in UPSC Prelims GS-1. Our 16-year archive (2011–2026) contains 312 authentic Economy PYQs—including 20 questions in 2026 and 17 in 2025."
            },
            {
                "q": "How to prepare economy for UPSC prelims?",
                "a": "Focus on conceptual clarity over rote data: 1. Master NCERT Class 11–12 Macroeconomics (Monetary Policy, Repo/CRR, Fiscal Deficit, BoP). 2. Read Economic Survey and Union Budget highlights. 3. Solve the last 10–16 years of UPSC Economy PYQs topic-wise to recognize RBI and capital market traps."
            },
            {
                "q": "Can you provide me with a topic-wise PYQ for the UPSC economy section?",
                "a": "Yes. This page organizes all 312 UPSC Prelims Economy PYQs (2011–2026) topic-wise into Monetary Policy & RBI, Banking & Capital Markets, Fiscal Policy & Budget, External Sector & BoP, and Growth & Schemes—complete with official UPSC answer keys and explanations."
            },
            {
                "q": "Can I download UPSC Prelims Economy PYQs PDF with answers for free?",
                "a": "Yes. Filter any Economy topic above and click 'Save Topic-Wise PDF (With Answers)' to download or print a clean, ad-free PDF with verified official UPSC answers and explanations."
            }
        ]
    },
    "environment": {
        "name": "Environment & Ecology",
        "title": "UPSC Prelims Environment & Ecology PYQs Topic-Wise with Answers (2011–2026 PDF) | CookedMains",
        "description": "Solve 270+ UPSC Prelims Environment and Ecology PYQs topic-wise (last 10–16 years: 2011–2026) with official answers, PYQ analysis, important topics & free PDF download.",
        "keywords": "upsc prelims environment pyqs, environment and ecology upsc prelims pyqs, upsc prelims environment pyq topic wise, environment pyq upsc prelims 2026, environment pyq upsc prelims last 10 years, upsc prelims environment pyqs pdf free download, upsc prelims environment pyq analysis, environment and ecology syllabus for upsc prelims",
        "icon": "🌿",
        "badge": "15–22 Qs / Year",
        "color": "emerald",
        "slug": "environment",
        "match_keys": ["Environment & Ecology", "Environment"],
        "syllabus_pillars": [
            {"name": "Biodiversity, National Parks & Species", "share": "~35–40%", "focus": "Tiger reserves, Ramsar wetlands, Biosphere reserves, IUCN Red List species & animal behavior"},
            {"name": "Climate Change & Global Conventions", "share": "~25–30%", "focus": "UNFCCC COP summits, CBD, CITES, Ramsar, Stockholm/Basel/Minamata, carbon markets & NDCs"},
            {"name": "Environmental Acts, Bodies & Pollution", "share": "~20–25%", "focus": "WPA 1972, EPA 1986, Forest Conservation Act, NGT, CPCB, EIA, air/water/e-waste rules"},
            {"name": "Ecology Concepts & Biogeochemical Cycles", "share": "~15%", "focus": "Food webs, ecological succession, mangroves, coral reefs, nitrogen/phosphorus cycles"}
        ],
        "faqs": [
            {
                "q": "What is the Environment and Ecology syllabus for UPSC Prelims?",
                "a": "The official UPSC Prelims GS Paper 1 syllabus covers 'General issues on Environmental Ecology, Biodiversity and Climate Change — that do not require subject specialization.' Questions blend static ecology concepts with current affairs on protected areas, species in news, environmental laws, and international climate treaties."
            },
            {
                "q": "What are the most important topics in Environment and Ecology for UPSC Prelims?",
                "a": "Based on 10–16 year PYQ analysis, the highest-yield topics are: (1) Protected Areas (National Parks, Tiger Reserves, Ramsar sites), (2) Species behavior & IUCN status, (3) Wildlife Protection Act 1972 & Environment Protection Act 1986, (4) UNFCCC/CBD/CITES conventions, and (5) Pollution norms & Biogeochemical cycles."
            },
            {
                "q": "What type of Environment questions are asked in UPSC Prelims (PYQ Analysis)?",
                "a": "UPSC increasingly asks statement-pair questions ('How many of the above statements/pairs are correct?') testing exact species-habitat matching, river-national-park overlaps, statutory bodies under specific Acts, and subtle elimination traps in international treaties."
            },
            {
                "q": "How many questions from Environment & Ecology come in UPSC Prelims?",
                "a": "Environment & Ecology (combined with Indian Forest Service overlap) consistently contributes 15 to 22 questions per year in GS Paper 1—making it one of the highest-ROI subjects alongside Polity and Economy."
            },
            {
                "q": "Where can I get UPSC Prelims Environment PYQs topic-wise PDF with answers?",
                "a": "All 2011–2026 Environment & Ecology PYQs are organized topic-wise with official UPSC answer keys, textbook references, and elimination traps right on this page—click 'Save Topic-Wise PDF (With Answers)' above for a free printable PDF."
            }
        ]
    },
    "history": {
        "name": "History & Art-Culture",
        "title": "UPSC History Prelims PYQs Topic-Wise (Ancient, Medieval, Modern & Art-Culture PDF) | CookedMains",
        "description": "Practice 270+ authentic UPSC Prelims History & Art-Culture PYQs (2011–2026) divided into Ancient, Medieval, Modern History & Art and Culture with official answer keys & PDF export.",
        "keywords": "upsc prelims history pyqs, ancient history pyq upsc prelims, medieval history pyq upsc prelims, modern history pyq upsc prelims, art and culture pyq upsc prelims topic wise, upsc prelims 2026 history questions",
        "icon": "📜",
        "badge": "15–22 Qs / Year",
        "color": "amber",
        "slug": "history",
        "match_keys": ["History & Culture", "History"],
        "sub_hubs": [
            {"slug": "ancient-history", "label": "🏺 Ancient History PYQs"},
            {"slug": "medieval-history", "label": "⚔️ Medieval History PYQs"},
            {"slug": "modern-history", "label": "🇮🇳 Modern History PYQs"},
            {"slug": "art-and-culture", "label": "🎨 Art & Culture PYQs"}
        ],
        "syllabus_pillars": [
            {"name": "Modern Indian History (1757–1947)", "share": "~35–40%", "focus": "Gandhian era, National Movement, Acts (1909/1919/1935), peasant/tribal uprisings, socio-religious reforms"},
            {"name": "Ancient Indian History", "share": "~25–30%", "focus": "Indus Valley, Vedic age, Mahajanapadas, Mauryas, Guptas, Sangam age, Buddhism & Jainism"},
            {"name": "Art, Architecture & Culture", "share": "~20–25%", "focus": "Temple architecture (Nagara/Dravida/Vesara), stupas, mural paintings, classical music/dance, UNESCO sites"},
            {"name": "Medieval Indian History", "share": "~15–20%", "focus": "Cholas, Delhi Sultanate, Vijayanagara, Mughals, Bhakti & Sufi movements, administrative terms"}
        ],
        "faqs": [
            {
                "q": "How many History questions are asked in UPSC Prelims?",
                "a": "History (Ancient, Medieval, Modern, and Art & Culture combined) accounts for 15 to 22 questions per year in UPSC Prelims GS Paper 1—roughly 30 to 44 marks."
            },
            {
                "q": "Which section of History has the highest weightage in UPSC Prelims?",
                "a": "Modern History and Ancient + Art & Culture together make up over 75% of History questions, with Medieval History (especially Vijayanagara, Cholas, Bhakti/Sufi, and administrative terms) contributing 3–5 high-value questions annually."
            },
            {
                "q": "Where can I practice Ancient, Medieval, Modern & Art-Culture PYQs separately?",
                "a": "Use the dedicated topic hubs right above: Ancient History PYQs, Medieval History PYQs, Modern History PYQs, and Art & Culture PYQs—each with official UPSC keys and printable PDF export."
            }
        ]
    },
    "modern-history": {
        "name": "Modern History",
        "title": "Modern History PYQ UPSC Prelims Topic-Wise (Last 10–16 Years PDF) | CookedMains",
        "description": "Practice UPSC Prelims Modern History PYQs topic-wise for the last 10–16 years (2011–2026) with official answer keys, explanations & PDF download. Covers 1857, Gandhian Era, Acts & Movements.",
        "keywords": "modern history pyq upsc prelims 2026, modern history pyq upsc prelims last 10 years, topic wise modern history questions upsc prelims, modern history pyq upsc prelims pdf, important topics in modern history for upsc prelims",
        "icon": "🇮🇳",
        "badge": "Highest ROI History",
        "color": "amber",
        "slug": "modern-history",
        "match_keys": ["History & Culture", "History"],
        "subtopic_keywords": ["modern", "national movement", "gandhi", "british", "congress", "1857", "1905", "1919", "1935", "1942", "governor", "viceroy", "reform", "peasant", "swadeshi", "constitutional", "freedom", "act ", "company", "revenue", "quit india", "non-cooperation", "civil disobedience"],
        "sub_hubs": [
            {"slug": "history", "label": "📜 All History PYQs"},
            {"slug": "ancient-history", "label": "🏺 Ancient History"},
            {"slug": "medieval-history", "label": "⚔️ Medieval History"},
            {"slug": "art-and-culture", "label": "🎨 Art & Culture"}
        ],
        "syllabus_pillars": [
            {"name": "Gandhian Era & Mass Movements", "share": "~40%", "focus": "Non-Cooperation, Civil Disobedience, Quit India, Round Table Conferences & Poona Pact"},
            {"name": "Constitutional Acts & British Policies", "share": "~25%", "focus": "Regulating Act 1773, Charter Acts, GOI Acts 1909, 1919, 1935, Cabinet Mission & Cripps"},
            {"name": "Socio-Religious & Peasant/Tribal Revolts", "share": "~20%", "focus": "1857 Revolt, Brahmo/Arya Samaj, Indigo, Santhal, Eka, Bardoli & Tebhaga movements"},
            {"name": "Personalities, Press & Organizations", "share": "~15%", "focus": "Newspapers, revolutionary societies, INC sessions & labour/trade union organizations"}
        ],
        "faqs": [
            {
                "q": "Does Modern History come in UPSC Prelims?",
                "a": "Yes—Modern Indian History is one of the highest-weightage core sections of UPSC Prelims GS Paper 1, typically contributing 6 to 10 questions every year."
            },
            {
                "q": "What are some important topics in Modern History for the UPSC Prelims exam?",
                "a": "High-yield topics include: Constitutional Acts (1909, 1919, 1935), Gandhian mass movements (1919–1942), Socio-Religious Reform Movements, Peasant & Tribal Uprisings, British land revenue systems, and freedom fighters/newspapers."
            },
            {
                "q": "What are some topic-wise PYQs for Modern History?",
                "a": "All 2011–2026 Modern History PYQs on this page are organized topic-wise (National Movement, Constitutional Development, British Annexations, Peasant Movements, Socio-Religious Reforms) with official UPSC keys and printable PDF export."
            },
            {
                "q": "Which books are best for Modern History UPSC Prelims?",
                "a": "Spectrum's 'A Brief History of Modern India' paired with Class 12 NCERT (Themes in Indian History Part III) and the last 10–16 years of topic-wise PYQs."
            }
        ]
    },
    "ancient-history": {
        "name": "Ancient History",
        "title": "Ancient History PYQ UPSC Prelims Topic-Wise PDF (Last 10–16 Years) | CookedMains",
        "description": "Solve UPSC Prelims Ancient History PYQs topic-wise (Indus Valley, Vedic, Mauryan, Gupta, Sangam, Buddhism & Jainism) for the last 10–16 years with official keys & PDF download.",
        "keywords": "ancient history pyq upsc prelims topic wise pdf, ancient history pyq upsc prelims last 10 years, ancient history pyq upsc prelims 2026, ancient history pyq upsc prelims pdf, ancient history syllabus upsc prelims",
        "icon": "🏺",
        "badge": "Core Terminology & Dynasties",
        "color": "amber",
        "slug": "ancient-history",
        "match_keys": ["History & Culture", "History"],
        "subtopic_keywords": ["ancient", "indus", "harappa", "vedic", "rigvedic", "maurya", "gupta", "sangam", "buddh", "jain", "mahajanapada", "ashoka", "satavahana", "pallava", "chalukya", "kushana", "numismatics", "epigraphy", "tamilakam"],
        "sub_hubs": [
            {"slug": "history", "label": "📜 All History PYQs"},
            {"slug": "medieval-history", "label": "⚔️ Medieval History"},
            {"slug": "modern-history", "label": "🇮🇳 Modern History"},
            {"slug": "art-and-culture", "label": "🎨 Art & Culture"}
        ],
        "syllabus_pillars": [
            {"name": "Indus Valley & Vedic Age", "share": "~25%", "focus": "Harappan sites, town planning, Rigvedic vs Later Vedic economy, rivers & terminology"},
            {"name": "Buddhism, Jainism & Philosophy", "share": "~30%", "focus": "Sects, councils, Bodhisattvas, Tirthankaras, texts & philosophical schools"},
            {"name": "Mauryan, Gupta & Post-Mauryan", "share": "~25%", "focus": "Ashokan edicts, administrative officers, foreign travellers, numismatics & epigraphy"},
            {"name": "Sangam Age & South Indian Kingdoms", "share": "~20%", "focus": "Cheras, Cholas, Pandyas, Satavahanas, Pallavas, ports & Tamil literature"}
        ],
        "faqs": [
            {
                "q": "Is Ancient History asked in UPSC Prelims?",
                "a": "Yes—UPSC regularly asks 4 to 7 questions directly from Ancient Indian History (plus overlapping Art & Culture questions) in GS Paper 1 every year."
            },
            {
                "q": "What is the syllabus for Ancient History for the UPSC Prelims exam?",
                "a": "It covers Prehistoric cultures, Indus Valley Civilization, Vedic Period, Mahajanapadas, Buddhism & Jainism, Mauryan Empire, Post-Mauryan dynasties, Gupta Age, Sangam Age, and Ancient administrative/economic terminology."
            },
            {
                "q": "What are some good books for Ancient History for the UPSC Prelims exam?",
                "a": "R.S. Sharma's Old NCERT (India's Ancient Past), Class 12 New NCERT (Themes in Indian History Part I), and Tamil Nadu Class 11 History textbook—paired with last 10–16 years of PYQs."
            },
            {
                "q": "What are some important topics in Ancient History for the UPSC Prelims exam?",
                "a": "Buddhism & Jainism terminology, Harappan sites & discoveries, Ashokan inscriptions, Sangam ports & literature, and Gupta/Mauryan administrative designations."
            }
        ]
    },
    "medieval-history": {
        "name": "Medieval History",
        "title": "Medieval History PYQ UPSC Prelims Topic-Wise PDF with Answers (2011–2026) | CookedMains",
        "description": "Practice UPSC Prelims Medieval History PYQs topic-wise (Cholas, Delhi Sultanate, Vijayanagara, Mughals, Bhakti & Sufi Movements) with official UPSC answer keys & PDF export.",
        "keywords": "upsc prelims medieval history pyqs pdf, medieval history pyq upsc prelims topic wise, medieval history questions in upsc prelims 2026, upsc prelims medieval history pyqs questions and answers",
        "icon": "⚔️",
        "badge": "Terminology & Kingdoms",
        "color": "amber",
        "slug": "medieval-history",
        "match_keys": ["History & Culture", "History"],
        "subtopic_keywords": ["medieval", "chola", "delhi sultanate", "mughal", "bhakti", "sufi", "vijayanagara", "bahmani", "maratha", "akbar", "shivaji", "alvars", "nayanars", "mansabdar", "iqta", "tughlaq", "khilji", "lodi", "sultan"],
        "sub_hubs": [
            {"slug": "history", "label": "📜 All History PYQs"},
            {"slug": "ancient-history", "label": "🏺 Ancient History"},
            {"slug": "modern-history", "label": "🇮🇳 Modern History"},
            {"slug": "art-and-culture", "label": "🎨 Art & Culture"}
        ],
        "syllabus_pillars": [
            {"name": "Early Medieval & Cholas / Rajputs", "share": "~25%", "focus": "Imperial Cholas, local self-government, Rashtrakutas, Palas, Pratiharas & agrarian terms"},
            {"name": "Delhi Sultanate & Vijayanagara", "share": "~35%", "focus": "Iqta system, market reforms, Vijayanagara kings, foreign travellers (Paes, Nuniz, Conti)"},
            {"name": "Mughal Empire & Marathas", "share": "~20%", "focus": "Mansabdari/Jagirdari, revenue terms, Akbar's policies & Maratha Ashtapradhan"},
            {"name": "Bhakti & Sufi Movements", "share": "~20%", "focus": "Alvars, Nayanars, Kabir, Nanak, Chaitanya, Chishti & Suhrawardi orders"}
        ],
        "faqs": [
            {
                "q": "How many Medieval History questions come in UPSC Prelims?",
                "a": "Medieval History typically contributes 3 to 6 questions in UPSC Prelims GS Paper 1, heavily focused on administrative/revenue terminology, Vijayanagara, Cholas, and Bhakti-Sufi saints."
            },
            {
                "q": "Which books are best for Medieval History UPSC Prelims?",
                "a": "Satish Chandra's Old NCERT (History of Medieval India), Class 12 New NCERT (Themes Part II), and solving all 2011–2026 Medieval History PYQs topic-wise."
            },
            {
                "q": "Where can I download UPSC Prelims Medieval History PYQs topic-wise PDF?",
                "a": "All Medieval History PYQs from 2011 to 2026 are solved on this page—click 'Save Topic-Wise PDF (With Answers)' above to download a clean PDF."
            }
        ]
    },
    "art-and-culture": {
        "name": "Art & Culture",
        "title": "Art and Culture PYQ UPSC Prelims Topic-Wise & Analysis (2011–2026 PDF) | CookedMains",
        "description": "Master UPSC Prelims Art and Culture PYQs topic-wise (Temple Architecture, Stupas, Sculptures, Paintings, Classical Music, Dance & UNESCO Heritage) with official keys & PDF.",
        "keywords": "upsc prelims art and culture pyqs, art and culture pyq upsc prelims topic wise, art and culture pyq upsc prelims 2026, art and culture pyq upsc prelims pdf, ancient history art and culture pyq upsc prelims, art and culture pyq upsc prelims analysis",
        "icon": "🎨",
        "badge": "Architecture & Heritage",
        "color": "amber",
        "slug": "art-and-culture",
        "match_keys": ["History & Culture", "History"],
        "subtopic_keywords": ["art", "culture", "architecture", "temple", "sculpture", "stupa", "painting", "mural", "music", "dance", "gharana", "heritage", "unesco", "buddhism", "jainism", "literature", "cinema", "festival", "theatre", "martial", "cave"],
        "sub_hubs": [
            {"slug": "history", "label": "📜 All History PYQs"},
            {"slug": "ancient-history", "label": "🏺 Ancient History"},
            {"slug": "medieval-history", "label": "⚔️ Medieval History"},
            {"slug": "modern-history", "label": "🇮🇳 Modern History"}
        ],
        "syllabus_pillars": [
            {"name": "Architecture & Sculptures", "share": "~35%", "focus": "Nagara, Dravida & Vesara temples, Buddhist stupas/chaityas/viharas, rock-cut caves"},
            {"name": "Paintings, Music & Dances", "share": "~25%", "focus": "Ajanta/Ellora/Mughal/Pahari paintings, Hindustani & Carnatic gharanas, 8 classical dances"},
            {"name": "Religions, Literature & Philosophy", "share": "~25%", "focus": "Buddhist/Jain texts, Sangam literature, Sanskrit dramas & philosophical schools"},
            {"name": "UNESCO Heritage & GI Tags", "share": "~15%", "focus": "World Heritage Sites, Intangible Cultural Heritage, folk theatres & festivals"}
        ],
        "faqs": [
            {
                "q": "How many Art and Culture questions are asked in UPSC Prelims?",
                "a": "Art and Culture contributes 4 to 7 questions annually in UPSC Prelims GS Paper 1, often overlapping with Ancient and Medieval Indian History."
            },
            {
                "q": "What are the best sources for UPSC Prelims Art and Culture?",
                "a": "Class 11 NCERT 'An Introduction to Indian Art', CCRT website notes, Nitin Singhania (selective), and 16-year topic-wise Art & Culture PYQs."
            },
            {
                "q": "Can I get Art and Culture PYQ UPSC Prelims topic-wise PDF with analysis?",
                "a": "Yes—every Art & Culture PYQ on this page includes the official UPSC answer key, standard reference, elimination trap analysis, and 1-click PDF export."
            }
        ]
    },
    "geography": {
        "name": "Geography & Mapping",
        "title": "UPSC Geography Prelims PYQs Topic-Wise with Answers (2011–2026 PDF) | CookedMains",
        "description": "Practice 200+ authentic UPSC Prelims Geography PYQs topic-wise (Geomorphology, Climatology, Oceanography, Indian Geography & Mapping) for the last 10–16 years with official answer keys & PDF export.",
        "keywords": "upsc prelims geography pyqs, upsc geography prelims questions topic wise, geography pyq upsc prelims last 10 years, geography pyq upsc prelims geomorphology, upsc prelims geography pyqs with answers pdf, upsc geography syllabus prelims",
        "icon": "🌍",
        "badge": "12–18 Qs / Year",
        "color": "sky",
        "slug": "geography",
        "match_keys": ["Geography", "Geography & Mapping"],
        "syllabus_pillars": [
            {"name": "Geomorphology & Physical", "share": "~15–20%", "focus": "Plate tectonics, earthquakes, volcanoes, landforms, rock cycle, earth's interior"},
            {"name": "Climatology & Oceanography", "share": "~20–25%", "focus": "Jet streams, El Niño/La Niña, cyclones, ocean currents, salinity, temperature inversions"},
            {"name": "Indian Geography & Drainage", "share": "~35–40%", "focus": "Himalayan & Peninsular rivers, Indian Monsoon, soils, crops, minerals & biosphere reserves"},
            {"name": "World Mapping & Places in News", "share": "~25–30%", "focus": "Strategic straits, seas, conflict zones, borders, Ramsar wetlands & national parks"}
        ],
        "faqs": [
            {
                "q": "How to study geography for UPSC prelims?",
                "a": "Start with Class 11 & 12 NCERTs (Fundamentals of Physical Geography & India: Physical Environment) alongside an Atlas (Oxford/Orient Blackswan). After each chapter—such as Geomorphology, Climatology, or Indian Drainage—immediately solve the last 10–16 years of topic-wise UPSC Prelims PYQs to master recurring conceptual traps and map-based pairings."
            },
            {
                "q": "How many questions from geography are in UPSC prelims?",
                "a": "UPSC typically asks 12 to 18 questions from Geography (including Mapping and Agriculture-linked questions) in GS Paper 1 every year, accounting for roughly 24 to 36 marks out of 200."
            },
            {
                "q": "Which geography comes in UPSC prelims?",
                "a": "UPSC Prelims covers four core pillars: (1) Geomorphology, (2) Climatology & Oceanography, (3) Indian Physical & Economic Geography (rivers, monsoons, soils, crops, minerals), and (4) World Mapping & Places in News."
            },
            {
                "q": "What is the UPSC syllabus for geography?",
                "a": "The official UPSC CSE Prelims GS Paper 1 syllabus states: 'Indian and World Geography — Physical, Social, Economic Geography of India and the World.' In practice, questions emphasize conceptual clarity in physical processes, Indian drainage/monsoon systems, and current-affairs-linked map locations."
            },
            {
                "q": "Where can I get UPSC Prelims Geography PYQs topic-wise with answers PDF (last 10–16 years)?",
                "a": "You can practice all 2011–2026 Geography PYQs topic-wise with official UPSC answer keys and explanations right on this page, or click 'Save Topic-Wise PDF' above to export a clean, printable copy with answers."
            }
        ]
    },
    "science-and-tech": {
        "name": "Science & Technology",
        "title": "UPSC Prelims Science and Technology PYQ Topic-Wise PDF & Analysis (2011–2026) | CookedMains",
        "description": "Practice 218 authentic UPSC Prelims Science and Technology PYQs topic-wise (2026, 2025, 2024, 2023 & 2011–2026) with official UPSC answer keys, analysis & free topic-wise PDF export.",
        "keywords": "upsc prelims science and technology pyq, science and technology pyq upsc prelims topic wise, science and technology upsc pyq prelims pdf, science and technology pyq upsc prelims topic wise pdf, science and technology pyq upsc prelims 2026, science and technology pyq upsc prelims 2025, science and technology pyq upsc prelims 2024, science and technology pyq upsc prelims 2023, science and tech pyq upsc prelims analysis, upsc cse prelims science and technology pyq",
        "icon": "🔬",
        "badge": "10–17 Qs / Year",
        "color": "indigo",
        "slug": "science-and-tech",
        "match_keys": ["Science & Technology", "Sci-Tech", "Science and Technology"],
        "syllabus_pillars": [
            {"name": "Biotechnology, Genetics & Health", "share": "~30%", "focus": "CRISPR-Cas9, mRNA/DNA vaccines, CAR-T cell therapy, stem cells, GM crops, antimicrobial resistance"},
            {"name": "Space Missions & Defense Tech", "share": "~25%", "focus": "ISRO PSLV/GSLV/LVM3, Gaganyaan, Aditya-L1, James Webb, hypersonic missiles, submarines & drones"},
            {"name": "IT, AI, Web3 & Quantum Tech", "share": "~25%", "focus": "Generative AI, blockchain, 5G/6G, quantum computing, semiconductors, RFID, Li-Fi & cybersecurity"},
            {"name": "Energy, Materials & Basic Science", "share": "~20%", "focus": "Green Hydrogen, lithium-ion/sodium-ion batteries, nuclear fusion/fission, nanomaterials & physics basics"}
        ],
        "faqs": [
            {
                "q": "How many questions from Science and Technology come in UPSC Prelims?",
                "a": "Science and Technology accounts for 10 to 17 questions every year in UPSC Prelims GS Paper-I (20 to 34 marks). Our 16-year archive (2011–2026) includes 218 authentic Sci-Tech PYQs, with 17 questions in 2026, 16 in 2025, 10 in 2024, and 16 in 2023."
            },
            {
                "q": "How to prepare Science and Technology for UPSC Prelims?",
                "a": "Focus on applied concepts behind current affairs rather than deep engineering formulas: cover NCERT Class 6–10 basics (especially Biology & Physics), track ISRO/DRDO/biotech breakthroughs from the past 18 months, and solve topic-wise Science and Technology UPSC Prelims PYQs (2011–2026) to spot UPSC's 'all of the above' application traps."
            },
            {
                "q": "Can I get Science and Technology PYQ UPSC Prelims topic-wise PDF with analysis?",
                "a": "Yes. All 218 Science and Technology PYQs on this page are organized into Biotechnology & Health, Space & Defense, IT/AI & Quantum, and Energy & Basic Science—complete with official UPSC answer keys, trap analysis, and 1-click PDF export via 'Save Topic-Wise PDF'."
            },
            {
                "q": "Which topics are most important in Science and Technology for UPSC Prelims 2026?",
                "a": "Recent 2023–2026 UPSC Prelims trend analysis shows heavy emphasis on Biotechnology (gene editing, vaccines, immunity), Space technology (orbits, probes, gravitational waves), Emerging IT (AI, quantum, semiconductors), and Clean Energy (green hydrogen, battery tech)."
            }
        ]
    }
}

# Alias mapping
SLUG_ALIASES = {
    "polity-governance": "polity",
    "economy-banking": "economy",
    "environment-ecology": "environment",
    "history-culture": "history",
    "modern": "modern-history",
    "ancient": "ancient-history",
    "medieval": "medieval-history",
    "art-culture": "art-and-culture",
    "geography-mapping": "geography",
    "science-tech": "science-and-tech",
    "sci-tech": "science-and-tech"
}

_QUESTIONS_CACHE: Optional[List[Dict[str, Any]]] = None

def _classify_economy_topic(q: Dict[str, Any]) -> str:
    txt = (str(q.get("sub_topic", "")) + " " + str(q.get("question_text", ""))).lower()
    if any(k in txt for k in ["rbi", "monetary", "repo", "inflation", "cpi", "wpi", "cbdc", "liquidity", "slr", "crr", "interest rate"]):
        return "Monetary Policy & RBI"
    if any(k in txt for k in ["bank", "npa", "nbfc", "bond", "sebi", "stock", "equity", "capital market", "share", "treasury", "g-sec", "debenture", "financial market", "tokenization"]):
        return "Banking & Capital Markets"
    if any(k in txt for k in ["budget", "fiscal", "tax", "gst", "deficit", "finance commission", "frbm", "subsidy", "disinvestment", "revenue", "expenditure"]):
        return "Fiscal Policy & Budget"
    if any(k in txt for k in ["bop", "balance of payment", "export", "import", "fdi", "fii", "imf", "world bank", "wto", "exchange rate", "rupee", "forex", "tariff", "trade"]):
        return "External Sector & BoP"
    return "Growth, Schemes & Agri"

def _classify_scitech_topic(q: Dict[str, Any]) -> str:
    txt = (str(q.get("sub_topic", "")) + " " + str(q.get("question_text", ""))).lower()
    if any(k in txt for k in ["bio", "gene", "dna", "rna", "crispr", "vaccine", "cell", "virus", "bacteria", "disease", "health", "protein", "crop", "genome", "clone", "antibiotic"]):
        return "Biotechnology & Health"
    if any(k in txt for k in ["space", "isro", "nasa", "satellite", "orbit", "missile", "defense", "defence", "rocket", "pslv", "gslv", "telescope", "planet", "black hole", "drone", "submarine"]):
        return "Space & Defense Tech"
    if any(k in txt for k in ["ai ", "artificial intelligence", "quantum", "blockchain", "5g", "cyber", "computer", "internet", "semiconductor", "chip", "software", "digital", "robot", "laser", "rfid"]):
        return "IT, AI & Quantum Tech"
    return "Energy, Materials & Basics"

def _classify_history_subhub(q: Dict[str, Any]) -> str:
    """
    Mutually-exclusive classifier for History & Art-Culture PYQs into:
    'art-and-culture', 'modern-history', 'medieval-history', 'ancient-history', or 'other'.
    Checks sub_topic first with strict word/phrase patterns before falling back to question_text,
    preventing Ancient (e.g. Indus Valley, Vedic) or Modern (e.g. Acts, Reforms) from leaking
    into Art & Culture or each other.
    """
    st = str(q.get("sub_topic", "")).lower()
    txt = str(q.get("question_text", "")).lower()

    if re.search(r"sports|olympic|cricket|chess|kho kho|current books|world history", st):
        return "other"

    if re.search(
        r"art\s*&\s*culture|art\s+and\s+culture|art\s*&\s*architecture|temple architecture|"
        r"architecture\s*&\s*sculpture|mural|painting|music|dance|gharana|unesco|world heritage|"
        r"intangible cultural|traditional crafts|performing arts|martial|festival|cinema|stupa|"
        r"chaitya|vihara|tribal culture|awadhi architecture|classical language|indian language|"
        r"handloom|traditional textile|calendar system|shad-darshana|jain philosophy|"
        r"geographical indication|sacred geography|cultural geography",
        st,
    ):
        return "art-and-culture"

    if re.search(
        r"modern|national movement|freedom struggle|gandhi|non-cooperation|civil disobedience|"
        r"quit india|swadeshi|british|colonial|east india company|charter act|government of india act|"
        r"montagu|cripps|cabinet mission|land revenue|permanent settlement|ryotwari|"
        r"socio-religious reform|social & religious reform|brahmo|satyashodhak|peasant|"
        r"tribal uprising|santhal|revolutionary|ghadar|labour movement|trade union|"
        r"post-independence|nehru report|1857|1905|1919|1935|1942|swarajya|home rule",
        st,
    ):
        return "modern-history"

    if re.search(
        r"medieval|chola|delhi sultanate|mughal|vijayanagara|bahmani|maratha|bhakti|sufi|"
        r"alvars|nayanars|mansabdar|iqta|tughlaq|khilji|lodi|akbar|shivaji|ramanuja",
        st,
    ):
        return "medieval-history"

    if re.search(
        r"ancient|indus valley|harappa|vedic|rigvedic|maurya|ashoka|gupta|sangam|"
        r"buddhism|jainism|mahajanapada|satavahana|pallava|chalukya|kushana|"
        r"numismatics|epigraphy|archaeological|megalithic|tamilakam",
        st,
    ):
        return "ancient-history"

    # Strict word-boundary fallback on question_text only when sub_topic is uninformative
    if re.search(r"\b(architecture|temple|stupa|sculpture|painting|mural|music|raga|dance|gharana|unesco|heritage|bharatanatyam|kathak|kuchipudi)\b", txt):
        return "art-and-culture"
    if re.search(r"\b(gandhi|congress|british|viceroy|governor-general|1857|1905|1919|1935|1942|swadeshi|satyagraha|quit india|non-cooperation|civil disobedience)\b", txt):
        return "modern-history"
    if re.search(r"\b(mughal|sultanate|vijayanagara|chola|bhakti|sufi|akbar|babur|shivaji|maratha|mansabdar|iqta)\b", txt):
        return "medieval-history"
    if re.search(r"\b(harappan|indus valley|vedic|rigveda|maurya|ashoka|gupta|sangam|buddhism|jainism|mahajanapada|satavahana)\b", txt):
        return "ancient-history"

    return "other"


def _subject_to_slug(q: Dict[str, Any]) -> str:
    """Maps a PYQ question's subject (and History sub-hub) to its canonical /prelims/{slug} URL."""
    subj = str(q.get("subject") or "").strip()
    if subj in ("History & Culture", "History"):
        sub_k = _classify_history_subhub(q)
        if sub_k in ("modern-history", "ancient-history", "medieval-history", "art-and-culture"):
            return sub_k
        return "history"
    low = subj.lower()
    if "polity" in low:
        return "polity"
    if "economy" in low or "economic" in low:
        return "economy"
    if "environment" in low or "ecology" in low:
        return "environment"
    if "geography" in low:
        return "geography"
    if "science" in low or "tech" in low:
        return "science-and-tech"
    if "current" in low or "ir" in low or "international" in low:
        return "current-affairs"
    return "pyqs"


def _render_forensic_breakdown_html(q: Dict[str, Any]) -> str:
    """
    Renders the Forensic Option-by-Option Breakdown & Traps + Detailed Explanation + Reference
    consistently across all SEO pages (subject hubs, year archives, and individual QAPages),
    matching the Prelims PYQ Vault UI and using authoritative correct_index/correct_option.
    """
    opts = q.get("options", []) or []
    c_opt = str(q.get("correct_option", "") or "").strip()
    c_idx = q.get("correct_index", -1)
    is_dropped = (c_idx == -1 or c_opt.lower() in ("dropped", "cancel", "cancelled", "none"))
    letters = ["A", "B", "C", "D"]

    key_label = "Dropped Question (Bonus)" if is_dropped else f"Option ({html.escape(c_opt or (letters[c_idx] if 0 <= c_idx < len(letters) else '?'))})"
    key_pill_cls = (
        "bg-amber-500 text-slate-950" if is_dropped else "bg-emerald-500 text-slate-950"
    )
    key_banner_cls = (
        "bg-amber-500/15 border-amber-500/30" if is_dropped else "bg-emerald-500/15 border-emerald-500/30"
    )
    key_title_cls = (
        "text-amber-700 dark:text-amber-400" if is_dropped else "text-emerald-700 dark:text-emerald-400"
    )

    oa_list = q.get("option_analysis")
    cards_html = []
    if isinstance(oa_list, list) and len(oa_list) == len(opts):
        for idx, opt_text in enumerate(opts):
            item = oa_list[idx] if isinstance(oa_list[idx], dict) else {}
            letter = letters[idx] if idx < len(letters) else str(item.get("letter") or (idx + 1))
            is_correct = (not is_dropped) and (idx == c_idx or letter == c_opt)
            b_type = "correct" if is_correct else str(item.get("badge_type") or "trap").lower()
            raw_label = str(item.get("label") or ("Official UPSC Key" if is_correct else "Examiner Distractor"))
            label = html.escape(raw_label)
            diagnosis = html.escape(str(item.get("diagnosis") or "")).replace("\n", "<br>")
            craft = html.escape(str(item.get("examiner_craft") or "")).replace("\n", "<br>")

            if is_correct:
                badge_cls = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                role_text = "Correct Assertion"
            elif b_type == "extreme":
                badge_cls = "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30"
                role_text = "Examiner Decoy"
            elif b_type == "number":
                badge_cls = "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                role_text = "Examiner Decoy"
            elif b_type == "authority":
                badge_cls = "bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30"
                role_text = "Examiner Decoy"
            else:
                badge_cls = "bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30"
                role_text = "Examiner Decoy"

            verif_cls = "text-emerald-600 dark:text-emerald-400" if is_correct else "text-rose-600 dark:text-rose-400"
            verif_prefix = "✓ Verification: " if is_correct else "✗ Reality Check: "
            craft_html = ""
            if not is_correct and craft:
                craft_html = f'''
                <div class="text-amber-900 dark:text-amber-300/90 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                  <span class="font-bold font-mono uppercase text-[10px] tracking-wider text-amber-700 dark:text-amber-400">🧠 Decoy Craft: </span>
                  <span>{craft}</span>
                </div>'''

            cards_html.append(f'''
            <div class="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 flex flex-col gap-1.5 text-xs">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2">
                  <span class="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-black flex items-center justify-center text-[11px]">{letter}</span>
                  <span class="font-bold text-slate-800 dark:text-slate-200">{role_text}</span>
                </div>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold font-mono {badge_cls}">{label}</span>
              </div>
              <p class="text-slate-700 dark:text-slate-300 font-medium pl-7 leading-relaxed">{html.escape(str(opt_text))}</p>
              <div class="pl-7 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col gap-1.5 text-[11px] leading-relaxed">
                <div class="text-slate-700 dark:text-slate-300">
                  <strong class="{verif_cls}">{verif_prefix}</strong>
                  <span>{diagnosis}</span>
                </div>
                {craft_html}
              </div>
            </div>''')

    options_breakdown_block = ""
    if cards_html:
        options_breakdown_block = f'''
        <div class="flex flex-col gap-2">
          <span class="text-xs font-mono uppercase font-black text-amber-700 dark:text-amber-500 tracking-wider">🔬 Forensic Option-by-Option Breakdown &amp; Traps:</span>
          <div class="grid grid-cols-1 gap-2.5">
            {''.join(cards_html)}
          </div>
        </div>'''

    explanation = html.escape(str(q.get("explanation") or "")).replace("\n", "<br>")
    ref = html.escape(str(q.get("standard_book_ref") or "Standard UPSC Reference Material"))
    trap = html.escape(str(q.get("elimination_trap") or "")).replace("\n", "<br>")

    trap_block = f'''
    <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-1 text-xs">
      <span class="font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider text-[10px] flex items-center gap-1">🎯 Topper's Elimination Trap</span>
      <p class="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">{trap}</p>
    </div>''' if trap else ""

    return f'''
    <div class="flex flex-col gap-3.5 pt-1">
      <div class="p-3 rounded-xl border {key_banner_cls} flex items-center justify-between text-xs">
        <span class="font-black {key_title_cls}">Official UPSC Answer Key:</span>
        <span class="px-2.5 py-0.5 rounded-md {key_pill_cls} font-mono font-black text-xs">{key_label}</span>
      </div>
      {options_breakdown_block}
      {trap_block}
      <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        <span class="font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Detailed Explanation</span>
        <p class="leading-relaxed">{explanation}</p>
        <span class="text-[11px] text-amber-700 dark:text-amber-400 font-mono pt-2 border-t border-slate-200 dark:border-slate-800">📖 Reference: {ref}</span>
      </div>
    </div>'''


YEAR_CUTOFF_META: Dict[int, Dict[str, str]] = {
    2026: {
        "cutoff": "~90–95 / 200 (Target)",
        "safe_attempts": "80–88 Qs",
        "accuracy_note": "~58–62% Net Accuracy",
        "trend_tag": "Applied Concepts + Elimination Shift",
        "summary": "Balanced across static core NCERT/standard concepts and applied current linkages; eliminating pair-based traps determines final selection.",
    },
    2025: {
        "cutoff": "92.66 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~58% Net Accuracy",
        "trend_tag": "Conceptual Statement Pairs",
        "summary": "Moderately tough paper with strong Polity, Geography, Economy, and Sci-Tech weightage; rewarding precision over blind guesswork.",
    },
    2024: {
        "cutoff": "87.98 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~56% Net Accuracy",
        "trend_tag": "Return of Classic Elimination",
        "summary": "Shifted slightly back toward statement-combination options alongside 'How many pairs' questions, lifting the General cutoff to 87.98.",
    },
    2023: {
        "cutoff": "75.41 / 200",
        "safe_attempts": "78–85 Qs",
        "accuracy_tag": "~50% Net Accuracy",
        "accuracy_note": "~50% Net Accuracy",
        "trend_tag": "All-Time Low Cutoff",
        "summary": "Historic UPSC Prelims pattern shift introducing 'Only one / Only two / Only three' options on a massive scale, dropping General cutoff to 75.41.",
    },
    2022: {
        "cutoff": "88.22 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~56% Net Accuracy",
        "trend_tag": "Pair-Matching Entry",
        "summary": "First major appearance of 'How many pairs' questions in Geography/Environment alongside high-yield Economy & Polity concepts.",
    },
    2021: {
        "cutoff": "87.54 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~55% Net Accuracy",
        "trend_tag": "Current-Linked Static Depth",
        "summary": "Tested deep conceptual clarity in Polity (Rights/Parliament), History (Culture/Terms), and Environment/Sports nuances.",
    },
    2020: {
        "cutoff": "92.51 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~58% Net Accuracy",
        "trend_tag": "Agri & Sci-Tech Surge",
        "summary": "Heavy focus on Agriculture, emerging Science & Tech, and macro-economic RBI instruments during pandemic-era policy shifts.",
    },
    2019: {
        "cutoff": "98.00 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~60% Net Accuracy",
        "trend_tag": "Balanced Static-Current Mix",
        "summary": "Classic UPSC paper blending Laxmikanth Polity, Environment protected areas, and applied economic indicators.",
    },
    2018: {
        "cutoff": "98.00 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~60% Net Accuracy",
        "trend_tag": "Current Affairs Heavy",
        "summary": "Marked a clear transition toward analytical current affairs, government schemes, and international groupings.",
    },
    2017: {
        "cutoff": "105.34 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~63% Net Accuracy",
        "trend_tag": "Polity & Governance Peak",
        "summary": "Polity & Constitution dominated with 20+ direct conceptual questions, pushing the General cutoff above 105.",
    },
    2016: {
        "cutoff": "116.00 / 200",
        "safe_attempts": "82–88 Qs",
        "accuracy_note": "~68% Net Accuracy",
        "trend_tag": "Highest GS-Only Cutoff",
        "summary": "High-scoring current-affairs and schemes paper yielding the highest General cutoff (116.00/200) under the GS-merit format.",
    },
    2015: {
        "cutoff": "107.34 / 200",
        "safe_attempts": "78–84 Qs",
        "accuracy_note": "~64% Net Accuracy",
        "trend_tag": "First GS-Only Merit Year",
        "summary": "First year CSAT became qualifying (33%), making GS Paper-I solely decisive with a 107.34/200 General cutoff.",
    },
    2014: {
        "cutoff": "205 / 400 (GS+CSAT)",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~102.5/200 Equiv.",
        "trend_tag": "Combined GS + CSAT Era",
        "summary": "Combined GS + CSAT merit paper with rich Art & Culture, Ancient/Medieval terminology, and Environment coverage.",
    },
    2013: {
        "cutoff": "241 / 400 (GS+CSAT)",
        "safe_attempts": "82–88 Qs",
        "accuracy_note": "~120.5/200 Equiv.",
        "trend_tag": "Peak Combined Cutoff",
        "summary": "Combined GS + CSAT merit paper featuring classic NCERT Science, Geography, and Indian National Movement questions.",
    },
    2012: {
        "cutoff": "209 / 400 (GS+CSAT)",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~104.5/200 Equiv.",
        "trend_tag": "NCERT Core Dominance",
        "summary": "Combined GS + CSAT merit paper anchored in fundamental NCERT concepts, Biodiversity, and Parliament procedures.",
    },
    2011: {
        "cutoff": "198 / 400 (GS+CSAT)",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~99.0/200 Equiv.",
        "trend_tag": "New Prelims Pattern Debut",
        "summary": "Inaugural year of the current 100-question GS + CSAT Prelims format, testing Environment, Economy, and History fundamentals.",
    },
}

_CA_KEYWORDS = (
    "current affairs", "pib", "the hindu", "indian express", "economic survey",
    "union budget", "budget 20", "in the news", "recently", "latest",
    "global ", "index", "report ", "mission ", "yojana", "scheme",
    "initiative", "summit", "cop2", "cop 2", "ramsar", "gi tag",
    "award", "2020", "2021", "2022", "2023", "2024", "2025", "2026",
)


def _is_current_affairs_pyq(q: Dict[str, Any]) -> bool:
    """Heuristically classifies a PYQ as Current-Linked vs Static Core."""
    blob = f"{q.get('standard_book_ref', '')} {q.get('sub_topic', '')} {q.get('question_text', '')}".lower()
    return any(kw in blob for kw in _CA_KEYWORDS)


def _compute_forensic_stats(questions: List[Dict[str, Any]], topic_fn=None) -> Dict[str, Any]:
    """Computes difficulty distribution, Static vs Current-Linked split, and top topics."""
    total = len(questions) or 1
    easy = sum(1 for q in questions if str(q.get("difficulty", "")).strip().lower() == "easy")
    tough = sum(1 for q in questions if str(q.get("difficulty", "")).strip().lower() == "tough")
    moderate = max(0, len(questions) - easy - tough)
    ca_cnt = sum(1 for q in questions if _is_current_affairs_pyq(q))
    static_cnt = max(0, len(questions) - ca_cnt)

    topic_counts: Dict[str, int] = {}
    for q in questions:
        t = topic_fn(q) if topic_fn else str(q.get("sub_topic") or q.get("subject") or "General").strip()
        if t:
            topic_counts[t] = topic_counts.get(t, 0) + 1
    top_topics = sorted(topic_counts.items(), key=lambda x: -x[1])[:6]

    return {
        "total": len(questions),
        "easy": easy,
        "moderate": moderate,
        "tough": tough,
        "easy_pct": round(easy * 100 / total, 1),
        "mod_pct": round(moderate * 100 / total, 1),
        "tough_pct": round(tough * 100 / total, 1),
        "ca_cnt": ca_cnt,
        "static_cnt": static_cnt,
        "ca_pct": round(ca_cnt * 100 / total, 1),
        "static_pct": round(static_cnt * 100 / total, 1),
        "top_topics": top_topics,
    }


def _render_diff_and_source_cards(stats: Dict[str, Any]) -> str:
    """Shared Light+Dark cards for Difficulty Split and Static vs Current-Affairs Split."""
    return f'''
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Difficulty Distribution -->
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">Difficulty Profile</span>
            <span class="text-[11px] font-mono text-slate-500 dark:text-slate-400">{stats["total"]} Qs Analyzed</span>
          </div>
          <div class="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800 mb-3 shadow-inner">
            <div style="width: {stats["easy_pct"]}%" class="bg-emerald-500 transition-all duration-500" title="Easy: {stats["easy"]} ({stats["easy_pct"]}%)"></div>
            <div style="width: {stats["mod_pct"]}%" class="bg-amber-500 transition-all duration-500" title="Moderate: {stats["moderate"]} ({stats["mod_pct"]}%)"></div>
            <div style="width: {stats["tough_pct"]}%" class="bg-rose-500 transition-all duration-500" title="Tough: {stats["tough"]} ({stats["tough_pct"]}%)"></div>
          </div>
          <div class="grid grid-cols-3 gap-2 text-xs">
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
              <span class="text-slate-700 dark:text-slate-300 font-semibold">Easy <strong class="font-mono text-slate-900 dark:text-white">{stats["easy"]}</strong> <span class="text-[10px] text-slate-500">({stats["easy_pct"]}%)</span></span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
              <span class="text-slate-700 dark:text-slate-300 font-semibold">Mod <strong class="font-mono text-slate-900 dark:text-white">{stats["moderate"]}</strong> <span class="text-[10px] text-slate-500">({stats["mod_pct"]}%)</span></span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
              <span class="text-slate-700 dark:text-slate-300 font-semibold">Tough <strong class="font-mono text-slate-900 dark:text-white">{stats["tough"]}</strong> <span class="text-[10px] text-slate-500">({stats["tough_pct"]}%)</span></span>
            </div>
          </div>
        </div>

        <!-- Static vs Current-Linked Split -->
        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="flex items-center justify-between mb-2.5">
            <span class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">Static Core vs Current-Linked</span>
            <span class="text-[11px] font-mono text-slate-500 dark:text-slate-400">Source Footprint</span>
          </div>
          <div class="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800 mb-3 shadow-inner">
            <div style="width: {stats["static_pct"]}%" class="bg-sky-500 transition-all duration-500" title="Static Core: {stats["static_cnt"]} ({stats["static_pct"]}%)"></div>
            <div style="width: {stats["ca_pct"]}%" class="bg-violet-500 transition-all duration-500" title="Current-Linked: {stats["ca_cnt"]} ({stats["ca_pct"]}%)"></div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0"></span>
              <span class="text-slate-700 dark:text-slate-300 font-semibold">Static Core <strong class="font-mono text-slate-900 dark:text-white">{stats["static_cnt"]}</strong> <span class="text-[10px] text-slate-500">({stats["static_pct"]}%)</span></span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0"></span>
              <span class="text-slate-700 dark:text-slate-300 font-semibold">Current-Linked <strong class="font-mono text-slate-900 dark:text-white">{stats["ca_cnt"]}</strong> <span class="text-[10px] text-slate-500">({stats["ca_pct"]}%)</span></span>
            </div>
          </div>
        </div>
      </div>
    '''


def load_pyqs() -> List[Dict[str, Any]]:
    global _QUESTIONS_CACHE
    if _QUESTIONS_CACHE is not None:
        return _QUESTIONS_CACHE
    try:
        if os.path.exists(DATA_PATH):
            with open(DATA_PATH, "r", encoding="utf-8") as f:
                _QUESTIONS_CACHE = json.load(f)
        else:
            _QUESTIONS_CACHE = []
    except Exception:
        _QUESTIONS_CACHE = []
    return _QUESTIONS_CACHE


def build_question_slug(q: Dict[str, Any]) -> str:
    """Builds a clean, SEO-friendly URL slug like '2011-q001-at-present-scientists-can-determine...'."""
    qid = str(q.get("id", "")).strip().lower()
    raw_text = str(q.get("question_text", "") or "").strip()
    if not raw_text:
        return qid
    cleaned = re.sub(r"[^a-z0-9]+", "-", raw_text.lower()).strip("-")
    if len(cleaned) > 72:
        cut = cleaned[:72]
        if "-" in cut:
            cut = cut.rsplit("-", 1)[0]
        cleaned = cut.strip("-")
    return f"{qid}-{cleaned}" if (qid and cleaned) else (qid or cleaned)


def _find_question_by_slug(raw_slug: str, all_questions: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Matches exact question ID, full question slug, or '{qid}-...' prefix."""
    s = raw_slug.strip().lower()
    if not s:
        return None
    for q in all_questions:
        qid = str(q.get("id", "")).strip().lower()
        if qid == s or build_question_slug(q) == s:
            return q
    # Prefix match for '{qid}-anything' (e.g. truncated or older slug)
    best_match = None
    best_len = -1
    for q in all_questions:
        qid = str(q.get("id", "")).strip().lower()
        if qid and s.startswith(f"{qid}-") and len(qid) > best_len:
            best_match = q
            best_len = len(qid)
    return best_match


def get_question_canonical_slug(qid_or_slug: str) -> Optional[str]:
    """Returns canonical slug for a question ID or slug, or None if not found."""
    all_questions = load_pyqs()
    if not all_questions:
        return None
    q = _find_question_by_slug(qid_or_slug, all_questions)
    return build_question_slug(q) if q else None


def get_prelims_seo_page(slug: str) -> Optional[str]:
    """
    Returns full pre-rendered HTML for a given subject slug or 4-digit year.
    Returns None if the slug does not match any known SEO target.
    """
    raw_slug = slug.strip().lower()
    norm_slug = SLUG_ALIASES.get(raw_slug, raw_slug)

    all_questions = load_pyqs()
    if not all_questions:
        return None

    # Check if subject
    if norm_slug in SUBJECT_META:
        meta = SUBJECT_META[norm_slug]
        match_keys = meta["match_keys"]
        filtered = [q for q in all_questions if q.get("subject") in match_keys]
        if norm_slug in ("modern-history", "ancient-history", "medieval-history", "art-and-culture"):
            filtered = [q for q in filtered if _classify_history_subhub(q) == norm_slug]
        else:
            sub_kws = meta.get("subtopic_keywords")
            if sub_kws:
                filtered = [
                    q for q in filtered
                    if any(kw in f"{q.get('sub_topic', '')} {q.get('question_text', '')}".lower() for kw in sub_kws)
                ]
        return render_subject_page(meta, filtered)

    # Check if 4-digit year between 2011 and 2026
    if raw_slug.isdigit() and 2011 <= int(raw_slug) <= 2026:
        year_num = int(raw_slug)
        filtered = [q for q in all_questions if q.get("year") == year_num]
        return render_year_page(year_num, filtered)

    # Check if single authentic question ID or descriptive question slug
    matching_q = _find_question_by_slug(raw_slug, all_questions)
    if matching_q:
        return render_question_page(matching_q, all_questions)

    return None


def render_subject_page(meta: Dict[str, Any], questions: List[Dict[str, Any]]) -> str:
    """Renders high-contrast, Schema-rich subject landing page."""
    subject_name = meta["name"]
    title = meta["title"]
    description = meta["description"]
    canonical_url = f"https://cookedmains.com/prelims/{meta['slug']}"
    count = len(questions)

    # Build Quiz Schema.org JSON-LD
    schema_questions = []
    for idx, q in enumerate(questions[:25]):  # Include up to 25 items in rich Quiz schema
        q_text = q.get("question_text", "").strip()
        opts = q.get("options", [])
        c_opt = q.get("correct_option", "")
        c_idx = q.get("correct_index", -1)
        
        correct_answer_text = ""
        if 0 <= c_idx < len(opts):
            correct_answer_text = f"Option {c_opt}: {opts[c_idx]}"
        elif opts:
            correct_answer_text = f"Option {c_opt}"

        schema_questions.append({
            "@type": "Question",
            "name": f"UPSC {q.get('year', 2024)} {subject_name} Question {idx + 1}",
            "text": q_text,
            "learningResourceType": "Practice problem",
            "educationalLevel": "Competitive exam",
            "suggestedAnswer": [{"@type": "Answer", "text": opt} for opt in opts],
            "acceptedAnswer": {
                "@type": "Answer",
                "text": correct_answer_text,
                "comment": {
                    "@type": "Comment",
                    "text": q.get("explanation", "")
                }
            }
        })

    quiz_schema = {
        "@context": "https://schema.org",
        "@type": ["Quiz", "ItemPage"],
        "name": f"UPSC Prelims {subject_name} PYQs (2011–2026)",
        "description": description,
        "educationalLevel": "UPSC Civil Services Examination (IAS/IPS)",
        "about": subject_name,
        "hasPart": schema_questions
    }

    # Build FAQPage Schema.org JSON-LD if FAQs are defined
    faqs_list = meta.get("faqs") or []
    faq_schema_script = ""
    faq_section_html = ""
    if faqs_list:
        faq_schema = {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": item["q"],
                    "acceptedAnswer": {"@type": "Answer", "text": item["a"]}
                }
                for item in faqs_list
            ]
        }
        faq_schema_script = f'<script type="application/ld+json">{json.dumps(faq_schema, ensure_ascii=False)}</script>'
        faq_items_html = []
        for f_idx, item in enumerate(faqs_list):
            open_attr = " open" if f_idx == 0 else ""
            faq_items_html.append(f'''
            <details{open_attr} class="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 light-card">
              <summary class="flex items-center justify-between cursor-pointer text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-amber-700 dark:text-amber-400 transition select-none">
                <span>{html.escape(item["q"])}</span>
                <span class="text-slate-400 group-open:rotate-180 transition ml-3 shrink-0">▼</span>
              </summary>
              <p class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{html.escape(item["a"])}</p>
            </details>
            ''')
        faq_section_html = f'''
        <section class="mt-12 space-y-4" aria-label="Frequently Asked Questions">
          <div class="border-b border-slate-200 dark:border-slate-800 pb-2">
            <h2 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">Frequently Asked Questions — UPSC {subject_name} Prelims</h2>
            <p class="text-xs text-slate-400 mt-0.5">Syllabus, weightage, strategy, and topic-wise PYQ answers</p>
          </div>
          <div class="space-y-3">
            {''.join(faq_items_html)}
          </div>
        </section>
        '''

    # Build Syllabus & Topic-Wise Subtopic Strip
    pillars = meta.get("syllabus_pillars") or []
    syllabus_section_html = ""
    if pillars:
        pillar_cards = "".join([
            f'''<div class="p-4 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 light-card">
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <span class="text-xs font-extrabold text-amber-700 dark:text-amber-400">{html.escape(p["name"])}</span>
                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">{html.escape(p["share"])}</span>
              </div>
              <p class="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{html.escape(p["focus"])}</p>
            </div>'''
            for p in pillars
        ])
        syllabus_section_html = f'''
        <section class="mb-8 space-y-3" aria-label="UPSC Syllabus and Topic Weightage">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">UPSC {subject_name} Prelims Syllabus &amp; 10-Year Weightage</h2>
            <span class="text-[11px] font-mono text-amber-700 dark:text-amber-400">Topic-Wise Breakdown</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pillar_cards}
          </div>
        </section>
        '''

    # Year filter pills (right at top so aspirants can jump to 2016, 2017, etc. in 1 click without scrolling)
    year_counts: Dict[str, int] = {}
    for q in questions:
        y_str = str(q.get("year") or "").strip()
        if y_str:
            year_counts[y_str] = year_counts.get(y_str, 0) + 1
    year_filter_pills = [
        f'<button type="button" data-year-filter="all" onclick="toggleSubjectYear(\'all\', this)" class="year-filter-pill px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer">All Years ({count})</button>'
    ]
    for y_str, y_cnt in sorted(year_counts.items(), key=lambda x: x[0], reverse=True):
        safe_y = html.escape(y_str)
        year_filter_pills.append(
            f'<button type="button" data-year-filter="{safe_y}" onclick="toggleSubjectYear(\'{safe_y}\', this)" class="year-filter-pill px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer">{safe_y} ({y_cnt})</button>'
        )

    # Sub-topic filter pills
    subtopic_counts: Dict[str, int] = {}
    for q in questions:
        if meta["slug"] == "economy":
            st = _classify_economy_topic(q)
        elif meta["slug"] == "science-and-tech":
            st = _classify_scitech_topic(q)
        else:
            st = str(q.get("sub_topic") or subject_name).strip()
        subtopic_counts[st] = subtopic_counts.get(st, 0) + 1

    # Compute Subject Forensic Analytics (16-year trend, difficulty, static vs current, top topics)
    def _subj_topic_fn(item: Dict[str, Any]) -> str:
        if meta["slug"] == "economy":
            return _classify_economy_topic(item)
        if meta["slug"] == "science-and-tech":
            return _classify_scitech_topic(item)
        return str(item.get("sub_topic") or subject_name).strip()

    subj_stats = _compute_forensic_stats(questions, topic_fn=_subj_topic_fn)
    avg_per_year = round(count / 16.0, 1)
    avg_marks = round(avg_per_year * 2.0, 1)
    c24 = year_counts.get("2024", 0)
    c25 = year_counts.get("2025", 0)
    c26 = year_counts.get("2026", 0)
    top_topic_name, top_topic_cnt = subj_stats["top_topics"][0] if subj_stats["top_topics"] else (subject_name, count)
    max_y_cnt = max([year_counts.get(str(y), 0) for y in range(2011, 2027)] + [1])

    year_bars_html = []
    for y in range(2011, 2027):
        y_str = str(y)
        y_cnt = year_counts.get(y_str, 0)
        bar_h = max(12, int(round(y_cnt * 100 / max_y_cnt))) if y_cnt > 0 else 4
        bar_color = "bg-amber-500 hover:bg-amber-400" if y >= 2024 else "bg-amber-500/70 dark:bg-amber-400/70 hover:bg-amber-500"
        if y_cnt == 0:
            bar_color = "bg-slate-200 dark:bg-slate-800"
        year_bars_html.append(
            f'<button type="button" onclick="var el=document.querySelector(\'.year-filter-pill[data-year-filter=&quot;{y_str}&quot;]\');if(el)el.click();" '
            f'title="UPSC {y_str}: {y_cnt} {html.escape(subject_name)} Qs (click to filter)" '
            f'class="group flex-1 min-w-[18px] flex flex-col items-center justify-end h-full cursor-pointer focus:outline-none">'
            f'<span class="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300 group-hover:text-amber-600 dark:group-hover:text-amber-400 mb-1 leading-none">{y_cnt}</span>'
            f'<div class="w-full max-w-[26px] rounded-t-md transition-all duration-300 {bar_color}" style="height: {bar_h}%"></div>'
            f'<span class="text-[9px] sm:text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1.5 leading-none">\'{y_str[2:]}</span>'
            f'</button>'
        )

    top_topic_chips = []
    for t_name, t_cnt in subj_stats["top_topics"]:
        t_pct = round(t_cnt * 100 / max(1, count), 1)
        safe_t = html.escape(t_name)
        top_topic_chips.append(
            f'<button type="button" onclick="filterSubjectSubtopic(\'{safe_t}\', null)" '
            f'class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-950/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 hover:text-amber-700 dark:hover:text-amber-400 transition cursor-pointer">'
            f'<span>{safe_t}</span>'
            f'<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono text-[10px] font-bold">{t_cnt} ({t_pct}%)</span>'
            f'</button>'
        )

    subject_analytics_html = f'''
    <section class="mb-8 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 light-card" aria-label="UPSC {subject_name} Prelims Forensic Analysis">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>📊</span> {subject_name} Prelims Forensic Analysis (2011–2026)
          </h2>
          <p class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">16-year year-wise weightage, difficulty mix, static vs current-linked split &amp; high-yield topics</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">Live Dataset Telemetry</span>
      </div>

      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Solved PYQs</div>
          <div class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 font-mono">{count} Qs</div>
          <div class="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">2011–2026 Official Keys</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Annual Average</div>
          <div class="text-xl sm:text-2xl font-black text-amber-700 dark:text-amber-400 mt-0.5 font-mono">{avg_per_year} Qs/Yr</div>
          <div class="text-[11px] text-slate-600 dark:text-slate-400 font-medium mt-0.5">~{avg_marks} Marks / Paper</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">2024 → 2025 → 2026</div>
          <div class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 font-mono">{c24} → {c25} → {c26}</div>
          <div class="text-[11px] text-sky-700 dark:text-sky-400 font-semibold mt-0.5">Recent 3-Year Trajectory</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Top Yield Topic</div>
          <div class="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1 leading-tight line-clamp-1" title="{html.escape(top_topic_name)}">{html.escape(top_topic_name)}</div>
          <div class="text-[11px] text-amber-700 dark:text-amber-400 font-mono font-bold mt-1">{top_topic_cnt} Questions Asked</div>
        </div>
      </div>

      <!-- 16-Year Bar Sparkline -->
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">16-Year {subject_name} Question Trend (2011–2026)</span>
          <span class="text-[11px] text-slate-500 dark:text-slate-400">Click any year bar to filter questions below</span>
        </div>
        <div class="flex items-end gap-1 sm:gap-2 h-28 pt-4 overflow-x-auto pb-1">
          {''.join(year_bars_html)}
        </div>
      </div>

      {_render_diff_and_source_cards(subj_stats)}

      <!-- Top High-Weightage Topics -->
      <div>
        <div class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">Highest-Weightage {subject_name} Topics (Click to Filter)</div>
        <div class="flex flex-wrap gap-2">
          {''.join(top_topic_chips)}
        </div>
      </div>
    </section>
    '''

    subtopic_pills = [
        f'<button type="button" onclick="filterSubjectSubtopic(\'all\', this)" class="subtopic-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer">All Topics ({count})</button>'
    ]
    for st_name, st_cnt in sorted(subtopic_counts.items(), key=lambda x: -x[1])[:10]:
        safe_st = html.escape(st_name)
        subtopic_pills.append(
            f'<button type="button" onclick="filterSubjectSubtopic(\'{safe_st}\', this)" class="subtopic-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer">{safe_st} ({st_cnt})</button>'
        )
    subtopic_strip_html = f'''
    <section class="mb-6 space-y-4 p-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm light-card" aria-label="Search and filter {subject_name} PYQs">
      <!-- Live Search Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div class="relative flex-1">
          <input id="subjectSearchInput" type="search" oninput="onSubjectSearchInput(this.value)" placeholder="Search {subject_name} PYQs by keyword, topic, year (e.g. 2016), or QID..." class="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">🔍</span>
          <button id="clearSubjectSearchBtn" type="button" onclick="clearSubjectFilters()" class="hidden absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer">Reset</button>
        </div>
        <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span id="subjectFilterCount" class="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">Showing {count} of {count} Qs</span>
        </div>
      </div>

      <!-- Instant Year Filter (Multi-select supported: click 2016 & 2017 together!) -->
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Filter {subject_name} by Exam Year <span class="font-normal normal-case text-[11px] text-slate-400">(tap multiple years, e.g. 2016 + 2017)</span></h2>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          {''.join(year_filter_pills)}
        </div>
      </div>

      <!-- Topic-Wise Filter -->
      <div>
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">Filter {subject_name} PYQs Topic-Wise</h2>
        <div class="flex flex-wrap items-center gap-1.5">
          {''.join(subtopic_pills)}
        </div>
      </div>
    </section>
    '''

    # Sub-hubs navigation (e.g. Ancient, Medieval, Modern, Art & Culture)
    sub_hubs = meta.get("sub_hubs") or []
    sub_hubs_html = ""
    if sub_hubs:
        hub_links = "".join([
            f'<a href="/prelims/{h["slug"]}" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition">{html.escape(h["label"])} →</a>'
            for h in sub_hubs
        ])
        sub_hubs_html = f'''
        <section class="mb-8 space-y-2.5" aria-label="Dedicated topic hubs">
          <h2 class="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Dedicated Topic Hubs</h2>
          <div class="flex flex-wrap items-center gap-2">
            {hub_links}
          </div>
        </section>
        '''

    # Render questions HTML
    cards_html = []
    for idx, q in enumerate(questions, 1):
        q_id = q.get("id", f"q{idx}")
        year = q.get("year", "PYQ")
        if meta["slug"] == "economy":
            raw_st = _classify_economy_topic(q)
        elif meta["slug"] == "science-and-tech":
            raw_st = _classify_scitech_topic(q)
        else:
            raw_st = q.get("sub_topic", subject_name)
        sub_topic = html.escape(raw_st)
        difficulty = html.escape(q.get("difficulty", "Moderate"))
        diff_color = "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60" if difficulty == "Tough" else "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60"
        
        q_text = html.escape(q.get("question_text", "")).replace("\n", "<br>")
        opts = q.get("options", [])
        c_opt = q.get("correct_option", "")
        c_idx = q.get("correct_index", -1)
        explanation = html.escape(q.get("explanation", "")).replace("\n", "<br>")
        ref = html.escape(q.get("standard_book_ref", "Standard UPSC Reference Material"))
        trap = html.escape(q.get("elimination_trap", ""))

        q_slug_val = html.escape(build_question_slug(q))
        raw_q_line = " ".join(str(q.get("question_text", "")).replace("\n", " ").split())
        searchable_raw = f"{q_id} {year} {raw_st} {raw_q_line[:160]}".lower()
        searchable_attr = html.escape(searchable_raw)

        if idx > 25:
            preview_txt = html.escape(raw_q_line[:190] + ("..." if len(raw_q_line) > 190 else ""))
            cards_html.append(f'''
        <article data-subtopic="{sub_topic}" data-year="{html.escape(str(year))}" data-search="{searchable_attr}" class="pyq-article-card p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-amber-500/40 transition light-card" id="{q_id}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">UPSC {year}</span>
              <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{sub_topic}</span>
              <span class="px-2 py-0.5 rounded-md text-xs font-semibold border {diff_color}">{difficulty}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <a href="/prelims/question/{q_slug_val}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition">
                <span>Full Solution &amp; Key</span>
                <span>→</span>
              </a>
              <a href="/prelims?subject={meta['slug']}&qid={q_id}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition">
                <span>Solve</span>
                <span>→</span>
              </a>
            </div>
          </div>
          <p class="text-slate-900 dark:text-slate-100 font-medium text-sm leading-relaxed">
            <a href="/prelims/question/{q_slug_val}" class="hover:text-amber-700 dark:hover:text-amber-400 transition">
              <span class="font-bold text-amber-700 dark:text-amber-400 mr-1">Q{idx}.</span> {preview_txt}
            </a>
          </p>
        </article>
        ''')
            continue

        opts_html = []
        letters = ["A", "B", "C", "D"]
        for opt_i, opt_text in enumerate(opts):
            letter = letters[opt_i] if opt_i < len(letters) else str(opt_i + 1)
            is_correct = (letter == c_opt or opt_i == c_idx)
            cls_base = "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-800 dark:text-slate-200"
            correct_badge = f'<span class="ml-auto text-xs font-bold bg-emerald-600 dark:bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700 dark:border-emerald-800 text-white dark:text-emerald-400">UPSC Key ({c_opt})</span>' if is_correct else ''
            
            opts_html.append(f'''
            <div class="flex items-start gap-3 p-3.5 rounded-lg border {cls_base} text-sm leading-relaxed">
              <span class="flex-shrink-0 w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center justify-center text-slate-700 dark:text-slate-300">{letter}</span>
              <div class="flex-1">{html.escape(str(opt_text))}</div>
              {correct_badge}
            </div>
            ''')

        trap_block = f'''
        <div class="mt-3 p-3 rounded-lg bg-rose-50 dark:bg-red-950/30 border border-rose-200 dark:border-red-900/40 text-xs text-rose-900 dark:text-red-200/90 leading-relaxed">
          <span class="font-bold text-rose-700 dark:text-red-400">⚠️ Elimination Trap:</span> {trap}
        </div>
        ''' if trap else ''

        forensic_html = _render_forensic_breakdown_html(q)
        summary_key = "Dropped Question" if (c_idx == -1 or str(c_opt).lower() == "dropped") else f"Option {c_opt}"
        cards_html.append(f'''
        <article data-subtopic="{sub_topic}" data-year="{html.escape(str(year))}" data-search="{searchable_attr}" class="pyq-article-card p-6 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-lg hover:border-slate-200 dark:border-slate-700 transition light-card" id="{q_id}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800/80">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">UPSC {year}</span>
              <span class="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{sub_topic}</span>
              <span class="px-2.5 py-1 rounded-md text-xs font-semibold border {diff_color}">{difficulty}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <a href="/prelims/question/{q_slug_val}" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition">
                <span>Full Solution</span>
                <span>→</span>
              </a>
              <a href="/prelims?subject={meta['slug']}&qid={q_id}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition">
                <span>🎯 Solve in Focus Mode</span>
                <span>→</span>
              </a>
            </div>
          </div>

          <p class="text-slate-900 dark:text-slate-100 font-medium text-base leading-relaxed mb-5">
            <span class="font-bold text-amber-700 dark:text-amber-400 mr-1.5">Q{idx}.</span> {q_text}
          </p>

          <div class="grid grid-cols-1 gap-2.5 mb-5">
            {''.join(opts_html)}
          </div>

          <details class="group rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
            <summary class="flex items-center justify-between cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400 transition select-none">
              <span class="flex items-center gap-2 flex-wrap">
                <span>🧠 Official UPSC Key &amp; Forensic Option Breakdown</span>
                <span class="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">Official Key: {summary_key}</span>
              </span>
              <span class="text-slate-500 group-open:rotate-180 transition">▼</span>
            </summary>
            <div class="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              {forensic_html}
            </div>
          </details>
        </article>
        ''')

    # Subject pills for internal linking
    subject_links = []
    for s_key, s_data in SUBJECT_META.items():
        is_cur = (s_key == meta["slug"])
        active_cls = "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20" if is_cur else "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-slate-200 dark:border-slate-700"
        subject_links.append(f'''
        <a href="/prelims/{s_key}" class="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition {active_cls}">
          {s_data["icon"]} {s_data["name"]}
        </a>
        ''')

    # Years pills
    year_links = []
    for y in range(2026, 2010, -1):
        year_links.append(f'''
        <a href="/prelims/pyqs/{y}" class="px-3 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-slate-200 dark:border-slate-700 transition">
          {y}
        </a>
        ''')

    return f'''<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <script>(function(){{try{{var t=localStorage.getItem('mainsmentor_theme');var d=window.location.search.includes('light=1')?false:(window.location.search.includes('dark=1')?true:(t?t==='dark':true));document.documentElement.classList.toggle('dark',d);}}catch(e){{}}}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <meta name="keywords" content="{html.escape(meta.get('keywords') or f'UPSC {subject_name} PYQs, UPSC Prelims {subject_name} topic wise, UPSC CSE {subject_name} questions with solutions, UPSC Official Answer Key')}">
  <link rel="canonical" href="{canonical_url}">

  <!-- OpenGraph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="{canonical_url}">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(description)}">
  <meta property="og:image" content="https://cookedmains.com/static/brand_logo_dark.png">

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{html.escape(title)}">
  <meta name="twitter:description" content="{html.escape(description)}">
  <meta name="twitter:image" content="https://cookedmains.com/static/brand_logo_dark.png">

  <!-- Schema.org Quiz JSON-LD -->
  <script type="application/ld+json">
  {json.dumps(quiz_schema, ensure_ascii=False, indent=2)}
  </script>
  {faq_schema_script}

  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap">
  <link rel="icon" type="image/png" href="/static/favicon-32x32.png">

  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body {{ font-family: 'Plus Jakarta Sans', sans-serif; }}
    .font-mono {{ font-family: 'JetBrains Mono', monospace; }}
    html.dark {{ background-color: #020617; color: #f8fafc; }}
    html.dark body {{ background-color: #020617; color: #f8fafc; }}
    html.dark .brand-logo-light {{ display: none !important; }}
    html.dark .brand-logo-dark {{ display: block !important; }}
    html:not(.dark) {{ background-color: #f8fafc; color: #0f172a; }}
    html:not(.dark) body {{ background-color: #f8fafc; color: #0f172a; }}
    html:not(.dark) .brand-logo-light {{ display: block !important; }}
    html:not(.dark) .brand-logo-dark {{ display: none !important; }}
    html:not(.dark) .light-card {{ background-color: #ffffff !important; border-color: #e2e8f0 !important; color: #0f172a !important; }}
  </style>
  <script>
    tailwind.config = {{
      darkMode: 'class',
      theme: {{
        extend: {{
          colors: {{
            slate: {{
              850: '#151f33',
              900: '#0f172a',
              950: '#020617'
            }}
          }}
        }}
      }}
    }};
  </script>
</head>
<body class="bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen antialiased selection:bg-amber-500 selection:text-slate-950">

  <!-- Sticky Top Conversion Banner -->
  <header class="sticky top-0 z-50 bg-white dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
    <div class="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <a href="/prelims" class="flex items-center gap-2 group">
          <img src="/static/brand_logo_light.png" alt="Cooked Mains Logo" class="brand-logo-light h-8 w-auto object-contain">
          <img src="/static/brand_logo_dark.png" alt="Cooked Mains Logo" class="brand-logo-dark h-8 w-auto object-contain">
          <div class="flex flex-col justify-center">
            <span class="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight flex items-center">
              Cooked <span class="text-amber-500 ml-1">Mains</span>
            </span>
            <span class="text-[9px] font-mono font-bold tracking-wider text-amber-500 uppercase leading-none mt-0.5">
              DASHBOARD
            </span>
          </div>
        </a>
        <span class="text-slate-600">/</span>
        <a href="/prelims/pyqs" class="text-xs font-semibold text-slate-400 hover:text-slate-800 dark:text-slate-200 transition">PYQs Archive</a>
        <span class="text-slate-600">/</span>
        <span class="text-xs font-bold text-amber-700 dark:text-amber-400">{subject_name}</span>
      </div>

      <div class="flex items-center gap-2.5">
        <a href="/prelims/cutoff-calculator" class="hidden sm:inline-flex text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:text-white px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:bg-slate-800 transition">
          📊 EV Calculator
        </a>
        <a href="/prelims/mock-tests" class="hidden sm:inline-flex text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:text-white px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:bg-slate-800 transition">
          ⚡ Mock Tests
        </a>
        <a href="/prelims?subject={meta['slug']}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-md shadow-amber-500/20 hover:scale-105 transition">
          <span>🚀 Practice in Timed Focus Mode</span>
          <span>→</span>
        </a>
      </div>
    </div>
  </header>

  <main class="max-w-5xl mx-auto px-4 py-8">
    <!-- Hero Header -->
    <div class="mb-8 p-6 sm:p-8 rounded-2xl bg-white dark:bg-gradient-to-b dark:from-slate-900 dark:to-slate-900/60 border border-slate-200 dark:border-slate-800 shadow-xl">
      <div class="flex flex-wrap items-center gap-2 mb-3">
        <span class="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30">{meta['badge']}</span>
        <span class="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{count} Solved Questions</span>
        <span class="px-2.5 py-1 rounded-md text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60">Official UPSC Keys 2011–2026</span>
      </div>

      <h1 class="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-3">
        {meta['icon']} UPSC Prelims {subject_name} PYQs Topic-Wise
      </h1>
      <p class="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-3xl mb-6">
        Authentic UPSC Civil Services Examination questions with official UPSC answer keys, standard textbook citations (NCERT, Laxmikanth, Economic Survey, Environment manuals), and examiner elimination traps.
      </p>

      <div class="flex flex-wrap items-center gap-3">
        <a href="/prelims?subject={meta['slug']}" class="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg shadow-amber-500/25 transition">
          🎯 Launch {subject_name} Sprint in Focus Player
        </a>
        <button type="button" onclick="window.print()" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30 transition cursor-pointer">
          📄 Save Topic-Wise PDF (With Answers)
        </button>
        <a href="/prelims/cutoff-calculator" class="px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition">
          Benchmark Expected Score (-0.66 EV)
        </a>
      </div>
    </div>

    {subject_analytics_html}
    {sub_hubs_html}
    {syllabus_section_html}
    {subtopic_strip_html}

    <!-- Subject Switcher Bar -->
    <section class="mb-8" aria-label="Browse all subjects">
      <div class="flex items-center justify-between mb-2">
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400">Filter by Core UPSC Disciplines</h2>
        <a href="/prelims/pyqs" class="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline">View All 16 Years →</a>
      </div>
      <div class="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {''.join(subject_links)}
      </div>
    </section>

    <!-- Year Archive Strip -->
    <section class="mb-8" aria-label="Browse by exam year">
      <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Jump to Specific Exam Year</h2>
      <div class="flex items-center gap-1.5 flex-wrap">
        {''.join(year_links)}
      </div>
    </section>

    <!-- Questions Feed -->
    <section class="space-y-6" aria-label="UPSC Questions List">
      <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <h2 class="text-lg font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <span>Official Questions Vault</span>
          <span class="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700">{count} Questions</span>
        </h2>
        <span class="text-xs text-slate-400">Strict UPSC Keys • Zero Hallucinations</span>
      </div>

      {''.join(cards_html)}
    </section>

    {faq_section_html}

    <!-- Bottom Conversion Card -->
    <div class="mt-12 p-8 rounded-2xl bg-gradient-to-r from-amber-50 via-white to-emerald-50 dark:from-amber-500/10 dark:via-slate-900 dark:to-emerald-500/10 border border-slate-200 dark:border-slate-800 text-center">
      <h3 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2">Ready to test your real UPSC Prelims speed?</h3>
      <p class="text-sm text-slate-400 max-w-xl mx-auto mb-6">
        Simulate actual exam pressure with our 100-Question UPSC Full Simulation and Sectional Sprints with instant negative marking penalty analytics.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <a href="/prelims" class="px-6 py-3 rounded-xl text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 shadow-lg shadow-amber-500/25 transition">
          🚀 Open Interactive Prelims Command Center
        </a>
        <a href="/prelims/mock-tests" class="px-5 py-3 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition">
          ⚡ Configure Custom Mock Test
        </a>
      </div>
    </div>
  </main>

  <footer class="mt-16 border-t border-slate-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-950 py-8 text-center text-xs text-slate-400">
    <p>© 2026 CookedMains. Authentic UPSC CSE Prelims &amp; Mains preparation technology.</p>
  </footer>
  <script>
    (function() {{
      var activeSubtopic = 'all';
      var activeYears = [];
      var searchQuery = '';
      var totalCount = {count};

      function syncYearPills() {{
        document.querySelectorAll('.year-filter-pill').forEach(function(b) {{
          var y = b.getAttribute('data-year-filter');
          var isSelected = (y === 'all' && activeYears.length === 0) || (y !== 'all' && activeYears.indexOf(y) !== -1);
          b.className = isSelected
            ? 'year-filter-pill px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer'
            : 'year-filter-pill px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer';
        }});
      }}

      function applySubjectFilters() {{
        var q = (searchQuery || '').trim().toLowerCase();
        var words = q ? q.split(/\\s+/).filter(Boolean) : [];
        var visible = 0;
        var parentSec = null;
        var ranked = [];
        document.querySelectorAll('.pyq-article-card').forEach(function(card) {{
          if (!parentSec) parentSec = card.parentNode;
          var stVal = card.getAttribute('data-subtopic') || '';
          var stMatch = (activeSubtopic === 'all' || stVal === activeSubtopic);
          var yr = card.getAttribute('data-year') || '';
          var yrMatch = (activeYears.length === 0 || activeYears.indexOf(yr) !== -1);
          var txt = card.getAttribute('data-search') || '';
          var score = 0;
          if (!q) {{
            score = 1;
          }} else {{
            var stLow = stVal.toLowerCase();
            var bodyTxt = (card.querySelector('p') ? card.querySelector('p').textContent : '').toLowerCase();
            var allInCore = words.every(function(w) {{
              var re = new RegExp('\\\\b' + w.replace(/[.*+?^${{}}()|[\\]\\\\]/g, '\\\\$&'), 'i');
              return re.test(stLow + ' ' + bodyTxt);
            }});
            var allInAny = allInCore || words.every(function(w) {{ return txt.indexOf(w) !== -1; }});
            if (allInCore) score = words.every(function(w) {{ return stLow.indexOf(w) !== -1; }}) ? 120 : 80;
            else if (allInAny) score = 15;
          }}
          if (stMatch && yrMatch && score > 0) {{
            card.style.display = '';
            visible++;
            ranked.push({{ el: card, sc: score }});
          }} else {{
            card.style.display = 'none';
          }}
        }});
        if (q && parentSec && ranked.length > 1) {{
          ranked.sort(function(a, b) {{ return b.sc - a.sc; }});
          ranked.forEach(function(item) {{ parentSec.appendChild(item.el); }});
        }}
        var cntEl = document.getElementById('subjectFilterCount');
        if (cntEl) cntEl.textContent = 'Showing ' + visible + ' of ' + totalCount + ' Qs';
        var resetBtn = document.getElementById('clearSubjectSearchBtn');
        if (resetBtn) resetBtn.classList.toggle('hidden', !q && activeYears.length === 0 && activeSubtopic === 'all');
      }}

      window.filterSubjectSubtopic = function(subtopic, btnEl) {{
        activeSubtopic = subtopic || 'all';
        document.querySelectorAll('.subtopic-pill').forEach(function(b) {{
          b.className = 'subtopic-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer';
        }});
        if (btnEl) {{
          btnEl.className = 'subtopic-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer';
        }}
        applySubjectFilters();
      }};

      window.toggleSubjectYear = function(yearStr, btnEl) {{
        if (yearStr === 'all') {{
          activeYears = [];
        }} else {{
          var idx = activeYears.indexOf(yearStr);
          if (idx === -1) activeYears.push(yearStr);
          else activeYears.splice(idx, 1);
        }}
        syncYearPills();
        applySubjectFilters();
      }};

      window.onSubjectSearchInput = function(val) {{
        searchQuery = val || '';
        applySubjectFilters();
      }};

      window.clearSubjectFilters = function() {{
        activeSubtopic = 'all';
        activeYears = [];
        searchQuery = '';
        var inp = document.getElementById('subjectSearchInput');
        if (inp) inp.value = '';
        syncYearPills();
        var firstSub = document.querySelector('.subtopic-pill');
        window.filterSubjectSubtopic('all', firstSub);
      }};

      // Support ?year=2016,2017 and ?q=... deep links
      try {{
        var params = new URLSearchParams(window.location.search);
        var yrParam = params.get('year');
        if (yrParam) {{
          activeYears = yrParam.split(',').map(function(s) {{ return s.trim(); }}).filter(Boolean);
          syncYearPills();
        }}
        var qParam = params.get('q');
        if (qParam) {{
          searchQuery = qParam;
          var inp = document.getElementById('subjectSearchInput');
          if (inp) inp.value = qParam;
        }}
        if (yrParam || qParam) applySubjectFilters();
      }} catch(e) {{}}
    }})();
  </script>
</body>
</html>'''


def render_year_page(year: int, questions: List[Dict[str, Any]]) -> str:
    """Renders year-specific UPSC Prelims solved question paper."""
    title = f"UPSC Question Paper {year} Prelims (IAS Pre Solved Paper & Official Key) | CookedMains"
    description = f"Solve the complete UPSC CSE Prelims {year} question paper (IAS General Studies Paper 1) with official answer keys, option-by-option breakdown, trap analysis & PDF print."
    canonical_url = f"https://cookedmains.com/prelims/pyqs/{year}"
    count = len(questions)

    # Simple Quiz schema
    schema_questions = []
    for idx, q in enumerate(questions[:25]):
        q_text = q.get("question_text", "").strip()
        opts = q.get("options", [])
        c_opt = q.get("correct_option", "")
        c_idx = q.get("correct_index", -1)
        ans_text = opts[c_idx] if 0 <= c_idx < len(opts) else f"Option {c_opt}"

        schema_questions.append({
            "@type": "Question",
            "name": f"UPSC Prelims {year} GS1 Question {idx + 1}",
            "text": q_text,
            "learningResourceType": "Practice problem",
            "educationalLevel": "Competitive exam",
            "suggestedAnswer": [{"@type": "Answer", "text": opt} for opt in opts],
            "acceptedAnswer": {
                "@type": "Answer",
                "text": ans_text,
                "comment": {
                    "@type": "Comment",
                    "text": q.get("explanation", "")
                }
            }
        })

    quiz_schema = {
        "@context": "https://schema.org",
        "@type": ["Quiz", "ItemPage"],
        "name": f"UPSC Prelims {year} Solved Paper",
        "description": description,
        "educationalLevel": "UPSC Civil Services Examination",
        "hasPart": schema_questions
    }

    # Render questions HTML
    cards_html = []
    letters = ["A", "B", "C", "D"]
    for idx, q in enumerate(questions, 1):
        q_id = q.get("id", f"q{idx}")
        subject_raw = q.get("subject", "General Studies")
        if subject_raw in ("History & Culture", "History"):
            sub_hub_key = _classify_history_subhub(q)
            sub_hub_labels = {
                "modern-history": "Modern History",
                "ancient-history": "Ancient History",
                "medieval-history": "Medieval History",
                "art-and-culture": "Art & Culture",
            }
            display_subject = sub_hub_labels.get(sub_hub_key, "History & Culture")
        else:
            display_subject = subject_raw
        subject = html.escape(display_subject)
        sub_topic = html.escape(q.get("sub_topic", ""))
        difficulty = html.escape(q.get("difficulty", "Moderate"))
        q_text = html.escape(q.get("question_text", "")).replace("\n", "<br>")
        opts = q.get("options", [])
        c_opt = q.get("correct_option", "")
        c_idx = q.get("correct_index", -1)
        explanation = html.escape(q.get("explanation", "")).replace("\n", "<br>")
        ref = html.escape(q.get("standard_book_ref", "Standard Reference"))

        q_slug_val = html.escape(build_question_slug(q))
        raw_q_line = " ".join(str(q.get("question_text", "")).replace("\n", " ").split())
        searchable_raw = f"{q_id} {display_subject} {q.get('sub_topic', '')} {raw_q_line[:160]}".lower()
        searchable_attr = html.escape(searchable_raw)

        if idx > 25:
            preview_txt = html.escape(raw_q_line[:190] + ("..." if len(raw_q_line) > 190 else ""))
            cards_html.append(f'''
        <article data-subject="{subject}" data-search="{searchable_attr}" class="pyq-year-card p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-amber-500/40 transition light-card" id="{q_id}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">{subject}</span>
              <span class="text-xs text-slate-500 dark:text-slate-400">{sub_topic}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <a href="/prelims/question/{q_slug_val}" class="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400">
                Full Solution &amp; Key →
              </a>
              <a href="/prelims?year={year}&qid={q_id}" class="text-xs font-semibold text-amber-700 dark:text-amber-300 hover:text-amber-500">
                Solve →
              </a>
            </div>
          </div>
          <p class="text-slate-900 dark:text-slate-100 font-medium text-sm leading-relaxed">
            <a href="/prelims/question/{q_slug_val}" class="hover:text-amber-700 dark:hover:text-amber-400 transition">
              <span class="font-bold text-amber-700 dark:text-amber-400 mr-1">Q{idx}.</span> {preview_txt}
            </a>
          </p>
        </article>
        ''')
            continue

        opts_html = []
        for opt_i, opt_text in enumerate(opts):
            letter = letters[opt_i] if opt_i < len(letters) else str(opt_i + 1)
            is_correct = (letter == c_opt or opt_i == c_idx)
            cls_base = "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-800 dark:text-slate-200"
            badge = f'<span class="ml-auto text-xs font-bold bg-emerald-600 dark:bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-700 dark:border-emerald-800 text-white dark:text-emerald-400">Key ({c_opt})</span>' if is_correct else ''
            opts_html.append(f'''
            <div class="flex items-start gap-3 p-3 rounded-lg border {cls_base} text-sm">
              <span class="flex-shrink-0 w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 font-bold text-xs flex items-center justify-center text-slate-700 dark:text-slate-300">{letter}</span>
              <div class="flex-1">{html.escape(str(opt_text))}</div>
              {badge}
            </div>
            ''')

        cards_html.append(f'''
        <article data-subject="{subject}" data-search="{searchable_attr}" class="pyq-year-card p-6 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-lg light-card" id="{q_id}">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800/80">
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">{subject}</span>
              <span class="text-xs text-slate-400">{sub_topic}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <a href="/prelims/question/{q_slug_val}" class="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400">
                Full Solution →
              </a>
              <a href="/prelims?year={year}&qid={q_id}" class="text-xs font-semibold text-amber-700 dark:text-amber-300 hover:text-amber-500">
                Solve in Focus Mode →
              </a>
            </div>
          </div>

          <p class="text-slate-900 dark:text-slate-100 font-medium text-base leading-relaxed mb-4">
            <span class="font-bold text-amber-700 dark:text-amber-400">Q{idx}.</span> {q_text}
          </p>

          <div class="grid grid-cols-1 gap-2 mb-4">
            {''.join(opts_html)}
          </div>

          <details class="group rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5">
            <summary class="flex items-center justify-between cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400 select-none">
              <span>🧠 Official Key: {'Dropped Question' if (c_idx == -1 or str(c_opt).lower() == 'dropped') else f'Option {c_opt}'} (Click for Forensic Option Breakdown)</span>
              <span class="group-open:rotate-180 transition">▼</span>
            </summary>
            <div class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              {_render_forensic_breakdown_html(q)}
            </div>
          </details>
        </article>
        ''')

    # Subject filter pills for this year
    year_subj_counts: Dict[str, int] = {}
    for q in questions:
        s_raw = q.get("subject", "General Studies")
        if s_raw in ("History & Culture", "History"):
            sub_k = _classify_history_subhub(q)
            s_disp = {
                "modern-history": "Modern History",
                "ancient-history": "Ancient History",
                "medieval-history": "Medieval History",
                "art-and-culture": "Art & Culture",
            }.get(sub_k, "History & Culture")
        else:
            s_disp = s_raw
        year_subj_counts[s_disp] = year_subj_counts.get(s_disp, 0) + 1

    year_subject_pills = [
        f'<button type="button" data-subj-filter="all" onclick="filterYearSubject(\'all\', this)" class="year-subj-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer">All Subjects ({count})</button>'
    ]
    for s_name, s_cnt in sorted(year_subj_counts.items(), key=lambda x: -x[1]):
        safe_s = html.escape(s_name)
        year_subject_pills.append(
            f'<button type="button" data-subj-filter="{safe_s}" onclick="filterYearSubject(\'{safe_s}\', this)" class="year-subj-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer">{safe_s} ({s_cnt})</button>'
        )

    # Compute Year Forensic Analytics
    year_stats = _compute_forensic_stats(questions)
    ymeta = YEAR_CUTOFF_META.get(year, {
        "cutoff": "~90 / 200",
        "safe_attempts": "80–86 Qs",
        "accuracy_note": "~58% Net Accuracy",
        "trend_tag": "GS Paper-I Analysis",
        "summary": f"Complete forensic breakdown of UPSC Prelims {year} GS Paper-I.",
    })
    sorted_year_subjs = sorted(year_subj_counts.items(), key=lambda x: -x[1])
    top_subj_name, top_subj_cnt = sorted_year_subjs[0] if sorted_year_subjs else ("General Studies", count)
    max_s_cnt = max([c for _, c in sorted_year_subjs] + [1])

    _subj_bar_colors = {
        "Polity & Governance": "bg-sky-500",
        "Economy": "bg-emerald-500",
        "Environment & Ecology": "bg-teal-500",
        "Geography": "bg-amber-500",
        "Science & Technology": "bg-indigo-500",
        "Modern History": "bg-rose-500",
        "Ancient History": "bg-orange-500",
        "Medieval History": "bg-purple-500",
        "Art & Culture": "bg-pink-500",
        "History & Culture": "bg-rose-500",
    }
    year_subj_bars = []
    for s_name, s_cnt in sorted_year_subjs:
        safe_s = html.escape(s_name)
        bar_w = max(6, int(round(s_cnt * 100 / max_s_cnt)))
        s_pct = round(s_cnt * 100 / max(1, count), 1)
        b_cls = _subj_bar_colors.get(s_name, "bg-slate-500")
        year_subj_bars.append(
            f'<button type="button" onclick="var el=document.querySelector(\'.year-subj-pill[data-subj-filter=&quot;{safe_s}&quot;]\');if(el)el.click();" '
            f'class="w-full text-left group p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition cursor-pointer">'
            f'<div class="flex items-center justify-between text-xs mb-1">'
            f'<span class="font-bold text-slate-800 dark:text-slate-200 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition">{safe_s}</span>'
            f'<span class="font-mono font-bold text-slate-700 dark:text-slate-300">{s_cnt} Qs <span class="text-[10px] text-slate-500">({s_pct}%)</span></span>'
            f'</div>'
            f'<div class="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">'
            f'<div class="h-full rounded-full {b_cls} transition-all duration-500" style="width: {bar_w}%"></div>'
            f'</div>'
            f'</button>'
        )

    year_top_topic_chips = [
        f'<span class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-950/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800">'
        f'<span>{html.escape(t_name)}</span>'
        f'<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono text-[10px] font-bold">{t_cnt} Qs</span>'
        f'</span>'
        for t_name, t_cnt in year_stats["top_topics"]
    ]

    year_analytics_html = f'''
    <section class="mb-6 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 light-card" aria-label="UPSC Prelims {year} Forensic Paper Analysis">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>📊</span> UPSC Prelims {year} Paper Forensic Analysis
          </h2>
          <p class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{html.escape(ymeta["summary"])}</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">{html.escape(ymeta["trend_tag"])}</span>
      </div>

      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Official Gen Cutoff</div>
          <div class="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5 font-mono">{html.escape(ymeta["cutoff"])}</div>
          <div class="text-[11px] text-slate-600 dark:text-slate-400 font-medium mt-0.5">{html.escape(ymeta["accuracy_note"])}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Avg Safe Attempts</div>
          <div class="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-400 mt-0.5 font-mono">{html.escape(ymeta["safe_attempts"])}</div>
          <div class="text-[11px] text-slate-600 dark:text-slate-400 font-medium mt-0.5">Optimal +2 / -0.66 EV Range</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Static vs Current</div>
          <div class="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5 font-mono">{year_stats["static_pct"]}% : {year_stats["ca_pct"]}%</div>
          <div class="text-[11px] text-sky-700 dark:text-sky-400 font-semibold mt-0.5">{year_stats["static_cnt"]} Static • {year_stats["ca_cnt"]} Current</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Highest Weightage</div>
          <div class="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-1 leading-tight line-clamp-1" title="{html.escape(top_subj_name)}">{html.escape(top_subj_name)}</div>
          <div class="text-[11px] text-amber-700 dark:text-amber-400 font-mono font-bold mt-1">{top_subj_cnt} Questions ({round(top_subj_cnt * 100 / max(1, count), 1)}%)</div>
        </div>
      </div>

      <!-- Subject-Wise Question Distribution -->
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">Subject-Wise Weightage in UPSC Prelims {year}</span>
          <span class="text-[11px] text-slate-500 dark:text-slate-400">Click any subject bar to filter questions below</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1">
          {''.join(year_subj_bars)}
        </div>
      </div>

      {_render_diff_and_source_cards(year_stats)}

      <!-- High-Weightage Sub-Topics -->
      <div>
        <div class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">Most Tested Topics in UPSC Prelims {year}</div>
        <div class="flex flex-wrap gap-2">
          {''.join(year_top_topic_chips)}
        </div>
      </div>
    </section>
    '''

    # Breadcrumb & FAQPage Schemas + Visible FAQ Accordion for Year Page SEO
    subj_summary_text = ", ".join(f"{s} ({c})" for s, c in sorted_year_subjs[:6])
    top_topics_text = ", ".join(f"{t} ({c})" for t, c in year_stats["top_topics"][:5])
    year_faqs = [
        {
            "q": f"What was the UPSC Prelims {year} General cutoff and safe attempts?",
            "a": f"The official UPSC Prelims {year} General category cutoff was {ymeta['cutoff']} ({ymeta['accuracy_note']}). Toppers typically targeted {ymeta['safe_attempts']} out of 100 GS Paper-I questions to clear comfortably under negative marking (-0.66 per wrong answer).",
        },
        {
            "q": f"How many questions were asked from each subject in UPSC Prelims {year}?",
            "a": f"In UPSC Prelims {year} GS Paper-I ({count} questions), the top subject allocations were: {subj_summary_text}.",
        },
        {
            "q": f"What was the difficulty level and Static vs Current Affairs split in UPSC Prelims {year}?",
            "a": f"Our forensic analysis of the {year} paper shows {year_stats['easy']} Easy ({year_stats['easy_pct']}%), {year_stats['moderate']} Moderate ({year_stats['mod_pct']}%), and {year_stats['tough']} Tough ({year_stats['tough_pct']}%) questions, with {year_stats['static_cnt']} Static Core ({year_stats['static_pct']}%) vs {year_stats['ca_cnt']} Current-Linked ({year_stats['ca_pct']}%) items.",
        },
        {
            "q": f"Which topics had the highest weightage in UPSC Prelims {year}?",
            "a": f"High-yield topics tested in UPSC Prelims {year} included: {top_topics_text}. Solving these official PYQs with elimination trap notes helps master recurring UPSC themes.",
        },
    ]
    year_breadcrumb_schema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://cookedmains.com/"},
            {"@type": "ListItem", "position": 2, "name": "UPSC Prelims PYQs", "item": "https://cookedmains.com/prelims/pyqs"},
            {"@type": "ListItem", "position": 3, "name": f"UPSC Prelims {year} Paper", "item": canonical_url},
        ],
    }
    year_faq_schema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": f["q"], "acceptedAnswer": {"@type": "Answer", "text": f["a"]}}
            for f in year_faqs
        ],
    }
    year_faq_items_html = []
    for f_idx, f_item in enumerate(year_faqs):
        open_attr = " open" if f_idx == 0 else ""
        year_faq_items_html.append(f'''
        <details{open_attr} class="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 light-card">
          <summary class="flex items-center justify-between cursor-pointer text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-amber-700 dark:hover:text-amber-400 transition select-none">
            <span>{html.escape(f_item["q"])}</span>
            <span class="text-slate-400 group-open:rotate-180 transition ml-3 shrink-0">▼</span>
          </summary>
          <p class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{html.escape(f_item["a"])}</p>
        </details>
        ''')
    year_faq_html = f'''
    <section class="mt-12 space-y-4" aria-label="UPSC Prelims {year} FAQs">
      <div class="border-b border-slate-200 dark:border-slate-800 pb-2">
        <h2 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">Frequently Asked Questions — UPSC Prelims {year}</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Official cutoff, subject weightage, difficulty &amp; static-current analysis</p>
      </div>
      <div class="space-y-3">
        {''.join(year_faq_items_html)}
      </div>
    </section>
    '''

    # Year archive strip
    year_links = []
    for y in range(2026, 2010, -1):
        is_cur = (y == year)
        active_cls = "bg-amber-500 text-slate-950 font-bold" if is_cur else "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
        year_links.append(f'''
        <a href="/prelims/pyqs/{y}" class="px-3 py-1.5 rounded-md text-xs font-semibold transition {active_cls}">
          {y}
        </a>
        ''')

    return f'''<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <script>(function(){{try{{var t=localStorage.getItem('mainsmentor_theme');var d=window.location.search.includes('light=1')?false:(window.location.search.includes('dark=1')?true:(t?t==='dark':true));document.documentElement.classList.toggle('dark',d);}}catch(e){{}}}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description)}">
  <link rel="canonical" href="{canonical_url}">

  <!-- OpenGraph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="{canonical_url}">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(description)}">
  <meta property="og:image" content="https://cookedmains.com/static/brand_logo_dark.png">

  <!-- Schema.org Quiz + BreadcrumbList + FAQPage JSON-LD -->
  <script type="application/ld+json">
  {json.dumps(quiz_schema, ensure_ascii=False, indent=2)}
  </script>
  <script type="application/ld+json">{json.dumps(year_breadcrumb_schema, ensure_ascii=False)}</script>
  <script type="application/ld+json">{json.dumps(year_faq_schema, ensure_ascii=False)}</script>

  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap">
  <link rel="icon" type="image/png" href="/static/favicon-32x32.png">

  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {{
      darkMode: 'class',
      theme: {{
        extend: {{
          colors: {{
            slate: {{
              850: '#151f33',
              900: '#0f172a',
              950: '#020617'
            }}
          }}
        }}
      }}
    }};
  </script>
  <style>
    body {{ font-family: 'Plus Jakarta Sans', sans-serif; }}
    .font-mono {{ font-family: 'JetBrains Mono', monospace; }}
    html.dark {{ background-color: #020617; color: #f8fafc; }}
    html.dark body {{ background-color: #020617; color: #f8fafc; }}
    html.dark .brand-logo-light {{ display: none !important; }}
    html.dark .brand-logo-dark {{ display: block !important; }}
    html:not(.dark) {{ background-color: #f8fafc; color: #0f172a; }}
    html:not(.dark) body {{ background-color: #f8fafc; color: #0f172a; }}
    html:not(.dark) .brand-logo-light {{ display: block !important; }}
    html:not(.dark) .brand-logo-dark {{ display: none !important; }}
    html:not(.dark) .light-card {{ background-color: #ffffff !important; border-color: #e2e8f0 !important; color: #0f172a !important; }}
  </style>
</head>
<body class="bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen antialiased">
  <header class="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
    <div class="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 sm:gap-3 min-w-0">
        <a href="/prelims" class="font-black text-slate-900 dark:text-white hover:text-amber-700 dark:hover:text-amber-400 whitespace-nowrap">CookedMains</a>
        <span class="text-slate-400 dark:text-slate-600">/</span>
        <a href="/prelims/pyqs" class="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap">PYQs</a>
        <span class="text-slate-400 dark:text-slate-600">/</span>
        <span class="text-xs font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">Prelims {year}</span>
      </div>
      <a href="/prelims?year={year}" class="px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 whitespace-nowrap shrink-0">
        <span class="hidden sm:inline">Solve {year} Paper with Timer →</span>
        <span class="sm:hidden">Solve {year} Paper →</span>
      </a>
    </div>
  </header>

  <main class="max-w-5xl mx-auto px-4 py-8">
    <div class="mb-6 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 light-card">
      <div class="flex flex-wrap items-start justify-between gap-3 mb-2">
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">UPSC Question Paper {year} — Prelims Solved Paper</h1>
        <button type="button" onclick="window.print()" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer shrink-0">🖨️ Save {year} Paper PDF</button>
      </div>
      <p class="text-slate-700 dark:text-slate-300 text-sm mb-4">Official IAS Prelims {year} preliminary question paper with verified keys, option-by-option breakdown, references, and trap analysis.</p>
      <div class="flex flex-wrap gap-1.5">
        {''.join(year_links)}
      </div>
    </div>

    {year_analytics_html}

    <!-- Search & Subject Filter Bar -->
    <section class="mb-6 space-y-3 p-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm light-card" aria-label="Search and filter {year} paper">
      <div class="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div class="relative flex-1">
          <input id="yearSearchInput" type="search" oninput="onYearSearchInput(this.value)" placeholder="Search UPSC {year} PYQs by keyword, subject, topic, or QID..." class="w-full pl-9 pr-14 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">🔍</span>
          <button id="clearYearSearchBtn" type="button" onclick="clearYearFilters()" class="hidden absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer">Reset</button>
        </div>
        <span id="yearFilterCount" class="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 shrink-0">Showing {count} of {count} Qs</span>
      </div>
      <div>
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">Filter {year} Paper by Subject</h2>
        <div class="flex flex-wrap items-center gap-1.5">
          {''.join(year_subject_pills)}
        </div>
      </div>
    </section>

    <section class="space-y-6">
      {''.join(cards_html)}
    </section>

    {year_faq_html}
  </main>

  <footer class="mt-16 border-t border-slate-200 dark:border-slate-800 py-8 text-center text-xs text-slate-500">
    <p>© 2026 CookedMains. All rights reserved.</p>
  </footer>
  <script>
    (function() {{
      var activeSubj = 'all';
      var searchQuery = '';
      var totalCount = {count};

      function applyYearFilters() {{
        var q = (searchQuery || '').trim().toLowerCase();
        var words = q ? q.split(/\\s+/).filter(Boolean) : [];
        var visible = 0;
        var parentSec = null;
        var ranked = [];
        document.querySelectorAll('.pyq-year-card').forEach(function(card) {{
          if (!parentSec) parentSec = card.parentNode;
          var subj = card.getAttribute('data-subject') || '';
          var subjMatch = (activeSubj === 'all' || subj === activeSubj);
          var txt = card.getAttribute('data-search') || '';
          var score = 0;
          if (!q) {{
            score = 1;
          }} else {{
            var subjLow = subj.toLowerCase();
            var bodyTxt = (card.querySelector('p') ? card.querySelector('p').textContent : '').toLowerCase();
            var allInCore = words.every(function(w) {{
              var re = new RegExp('\\\\b' + w.replace(/[.*+?^${{}}()|[\\]\\\\]/g, '\\\\$&'), 'i');
              return re.test(subjLow + ' ' + bodyTxt);
            }});
            var allInAny = allInCore || words.every(function(w) {{ return txt.indexOf(w) !== -1; }});
            if (allInCore) score = 80;
            else if (allInAny) score = 15;
          }}
          if (subjMatch && score > 0) {{
            card.style.display = '';
            visible++;
            ranked.push({{ el: card, sc: score }});
          }} else {{
            card.style.display = 'none';
          }}
        }});
        if (q && parentSec && ranked.length > 1) {{
          ranked.sort(function(a, b) {{ return b.sc - a.sc; }});
          ranked.forEach(function(item) {{ parentSec.appendChild(item.el); }});
        }}
        var cntEl = document.getElementById('yearFilterCount');
        if (cntEl) cntEl.textContent = 'Showing ' + visible + ' of ' + totalCount + ' Qs';
        var resetBtn = document.getElementById('clearYearSearchBtn');
        if (resetBtn) resetBtn.classList.toggle('hidden', !q && activeSubj === 'all');
      }}

      window.filterYearSubject = function(subj, btnEl) {{
        activeSubj = subj || 'all';
        document.querySelectorAll('.year-subj-pill').forEach(function(b) {{
          b.className = 'year-subj-pill px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition cursor-pointer';
        }});
        if (btnEl) {{
          btnEl.className = 'year-subj-pill px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition cursor-pointer';
        }}
        applyYearFilters();
      }};

      window.onYearSearchInput = function(val) {{
        searchQuery = val || '';
        applyYearFilters();
      }};

      window.clearYearFilters = function() {{
        activeSubj = 'all';
        searchQuery = '';
        var inp = document.getElementById('yearSearchInput');
        if (inp) inp.value = '';
        var firstPill = document.querySelector('.year-subj-pill');
        window.filterYearSubject('all', firstPill);
      }};
    }})();
  </script>
</body>
</html>'''


def render_question_page(q: Dict[str, Any], all_questions: Optional[List[Dict[str, Any]]] = None) -> str:
    """Renders a standalone semantic QAPage for an individual UPSC past question."""
    qid = html.escape(str(q.get("id", "")))
    year = q.get("year", "2024")
    subject = html.escape(str(q.get("subject", "General Studies")))
    sub_topic = html.escape(str(q.get("sub_topic", subject)))
    raw_text = q.get("question_text", "")
    escaped_text = html.escape(raw_text)
    
    headline_clean = " ".join(raw_text.replace("\n", " ").split())[:65]
    if len(raw_text) > 65:
        headline_clean += "..."
    escaped_headline = html.escape(headline_clean)
    
    title = f"UPSC {year} {subject}: {escaped_headline} ({qid})"
    description = f"UPSC Prelims {year} {subject} ({qid}) on {sub_topic}: {escaped_headline} Verified official UPSC answer key, elimination traps & standard references."
    q_slug = build_question_slug(q)
    canonical_url = f"https://cookedmains.com/prelims/question/{q_slug}"
    
    options = q.get("options", [])
    correct_opt = str(q.get("correct_option", "A")).upper()
    correct_idx = q.get("correct_index", 0)
    explanation = html.escape(q.get("explanation", "Official UPSC verified solution."))
    elim_trap = html.escape(q.get("elimination_trap", "UPSC tests subtle conceptual definitions."))
    book_ref = html.escape(q.get("standard_book_ref", ""))
    
    options_html = []
    accepted_answer_text = ""
    labels = ["A", "B", "C", "D"]
    for i, opt in enumerate(options):
        lbl = labels[i] if i < len(labels) else str(i+1)
        is_correct = (lbl == correct_opt) or (i == correct_idx)
        opt_text = html.escape(str(opt))
        if is_correct:
            accepted_answer_text = f"Option {lbl}: {opt_text}"
            options_html.append(f"""
            <div class="p-3.5 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/50 flex items-start gap-3">
              <span class="w-7 h-7 rounded-lg bg-emerald-500 text-slate-950 font-black flex items-center justify-center text-xs shrink-0">{lbl}</span>
              <div class="flex flex-col gap-0.5">
                <span class="text-xs font-bold text-emerald-700 dark:text-emerald-400">Official UPSC Key Confirmed</span>
                <p class="text-xs text-slate-900 dark:text-white font-medium">{opt_text}</p>
              </div>
            </div>""")
        else:
            options_html.append(f"""
            <div class="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
              <span class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs shrink-0">{lbl}</span>
              <p class="text-xs text-slate-700 dark:text-slate-300 pt-1">{opt_text}</p>
            </div>""")

    published_iso = "2026-12-05T00:00:00+05:30"
    schema_json = json.dumps({
        "@context": "https://schema.org",
        "@type": "QAPage",
        "mainEntity": {
            "@type": "Question",
            "name": f"UPSC Prelims {year} {subject}: {headline_clean}",
            "text": raw_text,
            "datePublished": published_iso,
            "author": {
                "@type": "Organization",
                "name": "CookedMains",
                "url": "https://cookedmains.com"
            },
            "answerCount": 1,
            "acceptedAnswer": {
                "@type": "Answer",
                "text": accepted_answer_text or explanation,
                "url": canonical_url,
                "datePublished": published_iso,
                "author": {
                    "@type": "Organization",
                    "name": "CookedMains",
                    "url": "https://cookedmains.com"
                },
                "upvoteCount": 0
            }
        }
    })

    mains_link = q.get("mains_linkage", {})
    mains_html = ""
    if mains_link and mains_link.get("question"):
        m_q = html.escape(mains_link.get("question", ""))
        m_p = html.escape(mains_link.get("paper", "GS"))
        mains_html = f"""
        <div class="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-slate-900 border border-amber-500/30 flex items-center justify-between gap-4 flex-wrap">
          <div class="flex flex-col gap-1 flex-1 min-w-[200px]">
            <span class="text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">✍️ Related Mains Question ({m_p})</span>
            <p class="text-xs text-slate-700 dark:text-slate-300 italic">"{m_q}"</p>
          </div>
          <a href="/?paper={m_p}&question={html.escape(mains_link.get('question', ''))}" target="_blank" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-md shrink-0">
            Evaluate Mains Copy →
          </a>
        </div>"""

    subject_slug = _subject_to_slug(q)
    prev_next_html = ""
    if all_questions:
        cur_id_low = str(q.get("id", "")).lower()
        cur_idx = next((i for i, item in enumerate(all_questions) if str(item.get("id", "")).lower() == cur_id_low), -1)
        if cur_idx != -1:
            prev_q = all_questions[cur_idx - 1] if cur_idx > 0 else None
            next_q = all_questions[cur_idx + 1] if cur_idx + 1 < len(all_questions) else None
            prev_link = (
                f'<a href="/prelims/question/{html.escape(build_question_slug(prev_q))}" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition">← Previous ({html.escape(str(prev_q.get("id", "")))})</a>'
                if prev_q else "<span></span>"
            )
            next_link = (
                f'<a href="/prelims/question/{html.escape(build_question_slug(next_q))}" class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition">Next ({html.escape(str(next_q.get("id", "")))}) →</a>'
                if next_q else "<span></span>"
            )
            prev_next_html = f'<div class="flex items-center justify-between gap-3 flex-wrap pt-2">{prev_link}{next_link}</div>'

    related_html = ""
    if all_questions:
        cur_id_low = str(q.get("id", "")).lower()
        cur_sub_low = str(q.get("subject", "")).strip().lower()
        cur_topic_low = str(q.get("sub_topic", "")).strip().lower()
        same_topic = []
        same_subject = []
        for item in all_questions:
            it_id = str(item.get("id", "")).lower()
            if not it_id or it_id == cur_id_low:
                continue
            if str(item.get("subject", "")).strip().lower() != cur_sub_low:
                continue
            if cur_topic_low and str(item.get("sub_topic", "")).strip().lower() == cur_topic_low:
                same_topic.append(item)
            else:
                same_subject.append(item)
        related_items = (same_topic + same_subject)[:6]
        if related_items:
            rel_cards = []
            for rq in related_items:
                r_slug = html.escape(build_question_slug(rq))
                r_year = html.escape(str(rq.get("year", "")))
                r_topic = html.escape(str(rq.get("sub_topic", rq.get("subject", ""))))
                r_stem = " ".join(str(rq.get("question_text", "")).replace("\n", " ").split())[:105]
                if len(str(rq.get("question_text", ""))) > 105:
                    r_stem += "..."
                rel_cards.append(
                    f'<a href="/prelims/question/{r_slug}" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 transition flex flex-col gap-1">'
                    f'<span class="text-[11px] font-bold text-amber-700 dark:text-amber-400">UPSC {r_year} · {r_topic}</span>'
                    f'<span class="text-xs text-slate-700 dark:text-slate-300 leading-snug">{html.escape(r_stem)}</span>'
                    f'</a>'
                )
            related_html = (
                '<section class="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3" aria-label="Related UPSC PYQs">'
                '<div class="flex items-center justify-between gap-2">'
                f'<h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">Related UPSC {subject} PYQs</h2>'
                f'<a href="/prelims/{subject_slug}" class="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline">All {subject} PYQs →</a>'
                '</div>'
                f'<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">{"".join(rel_cards)}</div>'
                '</section>'
            )

    return f"""<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <script>(function(){{try{{var t=localStorage.getItem('mainsmentor_theme');var d=window.location.search.includes('light=1')?false:(window.location.search.includes('dark=1')?true:(t?t==='dark':true));document.documentElement.classList.toggle('dark',d);}}catch(e){{}}}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <title>{title}</title>
  <meta name="description" content="{description}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{canonical_url}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="{canonical_url}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:image" content="https://cookedmains.com/static/brand_logo_dark.png">
  <script type="application/ld+json">
  {schema_json}
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {{
      darkMode: 'class',
      theme: {{
        extend: {{
          colors: {{
            amber: {{ 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706' }},
            slate: {{ 850: '#0f172a', 900: '#0b1120', 950: '#020617' }}
          }}
        }}
      }}
    }};
  </script>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap">
  <style>
    body {{ font-family: 'Plus Jakarta Sans', sans-serif; }}
    .font-mono {{ font-family: 'JetBrains Mono', monospace; }}
  </style>
</head>
<body class="bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen flex flex-col antialiased">
  <header class="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/60 backdrop-blur-md sticky top-0 z-40">
    <div class="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
      <a href="/" class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center font-black text-slate-950 text-sm">CM</div>
        <span class="font-black text-base text-slate-900 dark:text-white">Cooked<span class="text-amber-700 dark:text-amber-400">Mains</span></span>
        <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold ml-1">PYQ Vault</span>
      </a>
      <div class="flex items-center gap-3">
        <a href="/prelims/geo-atlas" class="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline transition">🗺️ Geo Atlas</a>
        <a href="/prelims/pyqs" class="text-xs font-semibold text-slate-400 hover:text-slate-900 dark:text-white transition">All PYQs</a>
        <a href="/prelims?qid={qid}&mode=focus" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shadow-md">
          Practice in Focus Mode →
        </a>
      </div>
    </div>
  </header>

  <main class="flex-1 max-w-4xl mx-auto px-4 py-8 w-full flex flex-col gap-6">
    <nav class="flex items-center gap-2 text-xs font-mono text-slate-500 flex-wrap" aria-label="Breadcrumb">
      <a href="/" class="hover:text-slate-700 dark:hover:text-slate-300">Home</a>
      <span>/</span>
      <a href="/prelims/pyqs" class="hover:text-slate-700 dark:hover:text-slate-300">Prelims PYQs</a>
      <span>/</span>
      <a href="/prelims/pyqs/{year}" class="hover:text-slate-700 dark:hover:text-slate-300">Prelims {year}</a>
      <span>/</span>
      <a href="/prelims/{subject_slug}" class="hover:text-slate-700 dark:hover:text-slate-300">{subject}</a>
      <span>/</span>
      <span class="text-amber-700 dark:text-amber-400 font-semibold">{qid}</span>
    </nav>

    <h1 class="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
      UPSC Prelims {year} {subject}: {escaped_headline}
    </h1>

    <div class="p-6 sm:p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col gap-5 shadow-2xl">
      <div class="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-black font-mono">UPSC CSE {year}</span>
          <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold">{subject}</span>
          <span class="text-xs text-slate-500">· {sub_topic}</span>
        </div>
        <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold font-mono">Verified Key Confirmed</span>
      </div>

      <div class="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-relaxed whitespace-pre-line">
        {escaped_text}
      </div>

      <div class="flex flex-col gap-2.5 pt-2">
        {''.join(options_html)}
      </div>

      {_render_forensic_breakdown_html(q)}

      {mains_html}

      {prev_next_html}

      {related_html}

      <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
        <span class="text-xs text-slate-400">Want to test under exam timer?</span>
        <a href="/prelims?qid={qid}&mode=focus" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-md flex items-center gap-1.5">
          <span>Solve in Timed Player</span>
          <span>→</span>
        </a>
      </div>
    </div>
  </main>

  <footer class="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500">
    © 2026 CookedMains · Authentic UPSC CSE Prelims Question Vault
  </footer>
</body>
</html>"""
