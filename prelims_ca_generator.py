# prelims_ca_generator.py - Dynamic UPSC Prelims Current Affairs & Reverse-Osmosis Question Generator
import os
import json
import re
import uuid
import random
from typing import List, Dict, Any, Optional
from concurrent.futures import ThreadPoolExecutor, as_completed
from google import genai
from google.genai import types

# Load .env file if present
env_path = os.path.join(os.path.dirname(__file__), ".env")
if os.path.exists(env_path):
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ[k.strip()] = v.strip().strip('"').strip("'")

from evaluator_engine import create_fast_gemini_client, parse_llm_json_response, get_active_gemini_models

CA_DATA_PATH = os.path.join(os.path.dirname(__file__), "static", "data", "current_affairs_pyqs.json")

def _get_gemini_client(api_key: Optional[str] = None):
    key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        return None
    return create_fast_gemini_client(key.strip())

# Verified UPSC Trusted Sources Repository & Topics Blueprint (2026–2027)
TRUSTED_SOURCE_DOMAINS = [
    {"source": "The Hindu / PIB", "domain": "Polity & Governance", "weight": 3, "sample_trigger": "Article 200 Presidential Assent Guidelines, Delimitation Commission criteria, Bharatiya Nyaya Sanhita rules, RPA 1951 transhumant pastoral voting rights"},
    {"source": "The Indian Express (Explained) / RBI Bulletin", "domain": "Economy & Agriculture", "weight": 3, "sample_trigger": "Index of Eight Core Industries weight revisions, Jalan Economic Capital Framework surplus transfer, Sovereign Green Bonds yield spread, PaRRVA algorithmic market surveillance by SEBI"},
    {"source": "Down To Earth / UNEP / FAO", "domain": "Environment & Ecology", "weight": 3, "sample_trigger": "International Year of Rangelands and Pastoralists 2026 (IYRP), C3 vs C4 photosynthetic pathway in savanna grasses, AMOC collapse and Indian summer monsoon tipping point, Shola-grassland exotic weed eradication (Conocarpus ban)"},
    {"source": "PIB / ISRO / DRDO / MeitY", "domain": "Science & Technology", "weight": 3, "sample_trigger": "Borophene 2D allotrope in aerospace lubricants, Netra AEW&C Mk-II AESA radar, Vikram-1 solid-fuel suborbital rocket stage, Qdenga tetravalent dengue vaccine immunogenicity"},
    {"source": "MEA / UN / WTO / IEA", "domain": "International Relations", "weight": 3, "sample_trigger": "11th NPT Review Conference Article VI non-proliferation compliance, US-Saudi 123 civil nuclear agreement, WTO Dispute Settlement Appellate Body deadlock and MPIA interim arrangement, India-Nordic clean energy grid partnership"},
    {"source": "ASI / National Museum / NCERT", "domain": "History & Culture", "weight": 3, "sample_trigger": "Thousand Pillar Kakatiya sandbox foundation engineering, Chola Leiden Copper Plates repatriation, Sanchi Stupa Sariputra relic diplomacy, Mohenjo-daro Dancing Girl centenary and lost-wax bronze casting"},
    # High-Priority PIB October 2026 Releases
    {"source": "PIB (October 2026) / NHRC / Law Commission / NCST", "domain": "Polity & Governance", "weight": 5, "sample_trigger": "Bonded Labour System (Abolition) Act 1976 & NHRC suo motu powers, NCST Art 338A ST safeguards, Law Commission Cooperative Federalism, PM Viksit Gram Swaraj Yojana & PESA, Rashtriya Ekta Diwas"},
    {"source": "PIB (October 2026) / NABARD / Ministry of Mines / MoF", "domain": "Economy & Agriculture", "weight": 5, "sample_trigger": "Andaman Sea offshore mineral block auctions (OAMDR Act 2002), NABKISAN WASH Social Bond, Sagarmala Finance Corporation (India's first Maritime NBFC), Additional Tax Devolution Art 280, Financial Inclusion Saturation Campaign, FSSAI Tea MRLs"},
    {"source": "PIB (October 2026) / MoEFCC / MNRE / CBD", "domain": "Environment & Ecology", "weight": 5, "sample_trigger": "India's 103 Ramsar Wetlands, CBD COP-17 Yerevan, Pumped Storage Hydropower (PSP), Carbon Capture Utilisation & Storage (CCUS), Green Hydrogen Mission, India-Japan Joint Crediting Mechanism (JCM), E85/E100 Flex Fuel norms, Catch the Rain"},
    {"source": "PIB (October 2026) / MeitY / DAE / DST", "domain": "Science & Technology", "weight": 5, "sample_trigger": "India's 5.56 km Free-Space QKD link (QNu Labs / BISAG-N / IIT Gandhinagar), UCIL Diamond Jubilee & uranium mining, Metal-free zinc-air battery catalyst (TTT-DHTD), Centaurus X-3 neutron star"},
    {"source": "PIB (October 2026) / MEA / BIMSTEC / SCO / BRICS", "domain": "International Relations", "weight": 5, "sample_trigger": "First BIMSTEC Home Ministers' Meet Delhi Declaration, 25th SCO Council of Heads of Government Dushanbe, 12th BRICS Parliamentary Forum, Dibrugarh-Dhaka Brahmaputra Cargo (NW-2 & Protocol on Inland Water Transit)"},
    # High-Priority PIB November 2026 Releases
    {"source": "PIB (November 2026) / Parliamentary Affairs / Constitution Day", "domain": "Polity & Governance", "weight": 5, "sample_trigger": "106th Constitutional Amendment (Women's Reservation) & CWP India Region, Constitution Day 2026 & Constituent Assembly, Constitution in 22 Eighth Schedule Languages, Lachit Borphukan & Battle of Saraighat 1671"},
    {"source": "PIB (November 2026) / Commerce / Power / Mines / DAHD", "domain": "Economy & Agriculture", "weight": 5, "sample_trigger": "Semicon 2.0 Portal & ECMS approvals, PLI ACC 10 GWh battery cells, Coal Gasification Scheme Round 3, Critical Minerals domestic & KABIL overseas push, Lakhpati Didi, Darjeeling Tea GI & Tea Board, National Milk Day & Dairy sector, Kamarajar Port (corporate port)"},
    {"source": "PIB (November 2026) / MoEFCC / NBA / UNFCCC", "domain": "Environment & Ecology", "weight": 5, "sample_trigger": "Second Global Stocktake (GST-2) at UNFCCC COP31 Antalya, International Big Cat Alliance (IBCA), Project Cheetah (Botswana & Kuno), Red Sanders CITES Appendix II & DRI seizure, National Biodiversity Authority (NBA) Access & Benefit Sharing (BD Act 2002), E20 Petrol & GRAP"},
    {"source": "PIB (November 2026) / ISRO / MeitY / DRDO / ICMR", "domain": "Science & Technology", "weight": 5, "sample_trigger": "GSLV-F18 & NVS-03 second-gen NavIC (L1/L5/S bands, 111.75E, indigenous atomic clock), IndiaAI Mission EKA-1 & Dhir foundation models, Pralay quasi-ballistic missile, India's Space Economy & IN-SPACe, Polar Stations (Maitri & Ny-Alesund) extreme solar particle event, ICMR SAMPADA anaemia survey"},
    {"source": "PIB (November 2026) / MEA / ASEAN / BIMSTEC", "domain": "International Relations", "weight": 5, "sample_trigger": "23rd India-ASEAN Summit & 21st East Asia Summit, First BIMSTEC Health Ministers' Meeting Colombo, India-Nepal Viksit Bharat & Samunnat Nepal partnership"},
    # Lower-Weight Defence & Military Exercises (2026) — less focused in UPSC, but never ignored
    {"source": "PIB / Ministry of Defence (UPSC CDS / CAPF / Prelims)", "domain": "Defence & Military Exercises", "weight": 1, "sample_trigger": "Exercise PRAGATI 1st edition (Umroi, 12 IOR partners), BIMSTEC Maritime Security Exercise 1st edition (Sri Vijaya Puram), Exercise Rahat Mitra (1st India-Myanmar tri-service HADR) & Sahayata Setu (AJHE-26), IMEX TTX & India's IONS Chair 2026-28, RIMPAC & MILAN 13th edition"}
]

PRELIMS_EXAMINER_SYSTEM_PROMPT = """You are a Senior Question Setter for the Union Public Service Commission (UPSC) Civil Services Preliminary Examination (General Studies Paper 1), calibrating questions for the 2027 exam based on the exact 2026 GS Paper I architecture.

YOUR MISSION:
Synthesize an authentic, rigorous, UPSC-grade Multiple Choice Question (MCQ) based on contemporary high-yield current affairs events from official UPSC-trusted sources (The Hindu, Indian Express Explained, PIB, Down to Earth, PRS Legislative Research, RBI Bulletins, and UNEP/FAO reports).

REVERSE-OSMOSIS PEDAGOGY:
UPSC does NOT ask superficial one-line news trivia. UPSC uses a dynamic news trigger (stimulus) as a gateway to test the underlying STATIC ROOT CONCEPT (NCERT Class 11/12, standard treatises like Laxmikanth, R.S. Sharma, Spectrum, Shankar/PMF IAS, Ramesh Singh, or statutory acts).

2026 GS PAPER I QUESTION & OPTION ARCHITECTURE (MANDATORY):
1. Reading & Analytical Load: Target ~75–85 words per question stem with layered statements, institutional details, and analytical reasoning (not short trivia).
2. Archetype Mix (rotate across these 2026-validated formats; AVOID overusing "How many pairs: Only one / Only two", which dropped from 47 in 2023 to only 2 in 2026):
   - Coded Statement Selection (~65%): "Consider the following statements... Which of the statements given above is/are correct?" with options ("1 and 2 only", "2 and 3 only", "1 and 3 only", "1, 2 and 3") OR Count-and-Identity Conclusion options ("All four statements are correct" / "Only one statement is correct, that is statement 2" / "There are two correct statements, including statement 1" / "There is no correct statement").
   - 3-Layer Evidence-to-Inference (~15%): Present 2–3 primary empirical/archaeological/policy observations, followed by 2–3 inferences, asking which inferences are logically supported by the given evidence (a statement can be factually true in isolation yet NOT supported by the evidence!).
   - Truth vs. Explanation (~10%): Statement-I and Statement-II testing whether both are true AND whether Statement-II actually explains Statement-I.
   - Demanding Match-the-Pairs (~10%): 4 specific items (bilateral projects, regional dynasties/rulers, temples, gharanas, treaties) matched via elimination-anchor combinations.
3. 5 Linguistic Examiner Traps (embed at least 1–2 in wrong statements):
   - Scope-changing words: "All", "Only", "Entirely", "Exclusively" (expanding a limited fact beyond evidence).
   - Time-changing words: "Initially", "Subsequently", "For the first time", "Before" (confusing introduction vs. expansion).
   - Causality-changing words: "Because", "Due to", "Resulted in", "Led to" (confusing association with proven cause).
   - Institutional precision: Swapping "Elected" vs "Appointed" vs "Nominated" vs "Selected", or swapping statutory bodies/ministries.
   - Qualifying/limiting words: "May" vs "Must" vs "Necessarily".
4. 2026 Subject Depth Priorities:
   - Economy & Finance (~19%), Science & Tech (~15%), International Relations / Bilateral Projects (~14%), History & Art & Culture (~20%: epigraphy, technical terminology, comparative peasant/political movements, post-annexation revenue policy, temple/music associations), Polity (~12%), Geography (~11%), Environment (~8%).
5. Static Root Linkage, Topper Elimination, Official Source Trust & Mains Linkage:
   - Clearly specify the NCERT/textbook bedrock (e.g., NCERT Class XI/XII, M. Laxmikanth, Spectrum, R.S. Sharma, Ramesh Singh, Shankar / PMF IAS), PIB / Ministry / statutory source, or UPSC CAPF / CDS / CSE PYQ linkage in `source_tag`, `standard_book_ref`, and `static_root`.
   - When a question is rooted in PIB, NCERT, standard books, or UPSC CAPF/CDS/CSE PYQs, highlight that official/static source name naturally to build aspirant trust.
   - STRICT CONFIDENTIALITY RULE: NEVER mention any private coaching institution or test-series brand name anywhere in any field.

STRICT JSON OUTPUT FORMAT:
You must output ONLY valid raw JSON with NO markdown backticks, NO formatting wrappers, matching this exact structure:
{
  "id": "ca-dyn-YYYYMM-XXX",
  "year": 2026,
  "month": "January 2026",
  "subject": "Environment & Ecology",
  "sub_topic": "Concrete sub-topic title",
  "difficulty": "Tough",
  "correct_option": "B",
  "correct_index": 1,
  "upsc_official_key": "Verified authentic key justification",
  "question_text": "In the context of recent developments...",
  "options": [
    "1 and 2 only",
    "2 and 3 only",
    "1 and 3 only",
    "1, 2 and 3"
  ],
  "explanation": "Statement 1 is incorrect because... Statement 2 is correct because... Statement 3 is correct because...",
  "standard_book_ref": "Specific NCERT / Laxmikanth / Govt Report citation",
  "elimination_trap": "How a topper eliminates Statement 1 to reach option B directly",
  "mains_linkage": {
    "paper": "GS3",
    "question": "Examine the policy implications of..."
  },
  "source_tag": "The Hindu / PIB / Down To Earth",
  "static_root": "Exact foundational NCERT static concept",
  "option_analysis": [
    {"option": "A", "status": "Incorrect", "verdict": "Explanation of trap in Option A"},
    {"option": "B", "status": "Correct", "verdict": "Matches authentic statutory and scientific criteria"},
    {"option": "C", "status": "Incorrect", "verdict": "Explanation of trap in Option C"},
    {"option": "D", "status": "Incorrect", "verdict": "Explanation of trap in Option D"}
  ]
}
"""

def generate_single_dynamic_ca_question(
    month: str = "January 2026",
    subject: str = "all",
    difficulty: str = "Tough",
    custom_topic: Optional[str] = None,
    api_key: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """
    Generates a single high-standard UPSC Prelims MCQ dynamically using Gemini.
    """
    client = _get_gemini_client(api_key=api_key)
    if not client:
        return None

    # Pick a theme / domain (weighted so PIB Oct/Nov 2026 get high priority and Military Exercises get lower weight)
    if subject and subject.lower() != "all":
        domain_candidates = [d for d in TRUSTED_SOURCE_DOMAINS if subject.lower() in d["domain"].lower()]
        pool = domain_candidates if domain_candidates else TRUSTED_SOURCE_DOMAINS
    else:
        pool = TRUSTED_SOURCE_DOMAINS
    weights = [int(d.get("weight", 3)) for d in pool]
    domain_info = random.choices(pool, weights=weights, k=1)[0]

    target_subject = domain_info["domain"]
    target_trigger = custom_topic or domain_info["sample_trigger"]
    target_source = domain_info["source"]

    user_prompt = f"""Generate an authentic UPSC Prelims Multiple Choice Question.

TARGET SPECIFICATIONS:
- Month / Temporal Context: {month}
- Subject: {target_subject}
- Difficulty Level: {difficulty}
- Source Pedagogy: {target_source}
- Contemporary Topic Seed / Theme: {target_trigger}
- Format: Statement-based (3 statements) or Pair-Matching.

Ensure authentic phrasing with subtle examiner traps, static root NCERT linkages, and complete 4-option distractor analysis.
Output raw JSON only."""

    try:
        model_name = "gemini-2.5-flash"
        response = client.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=PRELIMS_EXAMINER_SYSTEM_PROMPT,
                temperature=0.35,
                max_output_tokens=2200
            )
        )
        raw_text = response.text or ""
        parsed = parse_llm_json_response(raw_text)

        if not parsed or not isinstance(parsed, dict) or "question_text" not in parsed:
            return None

        # Clean up ID and metadata
        q_id = f"ca-dyn-{uuid.uuid4().hex[:8]}"
        parsed["id"] = q_id
        parsed["year"] = 2026
        parsed["month"] = month if month != "all" else parsed.get("month", "2026 Dossier")
        parsed["subject"] = target_subject
        if "options" not in parsed or len(parsed["options"]) != 4:
            return None

        # Determine correct index
        opt_char = parsed.get("correct_option", "A").upper()
        char_map = {"A": 0, "B": 1, "C": 2, "D": 3}
        parsed["correct_index"] = char_map.get(opt_char, 0)

        return parsed
    except Exception as e:
        print(f"Error generating dynamic CA question: {e}")
        return None


def generate_dynamic_prelims_ca_batch(
    count: int = 3,
    month: str = "January 2026",
    subject: str = "all",
    difficulty: str = "Tough",
    custom_topic: Optional[str] = None,
    api_key: Optional[str] = None,
    save_to_disk: bool = True
) -> List[Dict[str, Any]]:
    """
    Generates a batch of dynamic UPSC questions and optionally merges them into current_affairs_pyqs.json.
    """
    questions = []
    # Cap batch count between 1 and 10 to ensure high quality and prevent timeouts
    target_count = max(1, min(count, 30))

    # Generate in parallel for high speed and scale up to 30 Qs
    max_workers = min(6, target_count)
    if max_workers > 1:
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            futures = [
                executor.submit(
                    generate_single_dynamic_ca_question,
                    month=month,
                    subject=subject,
                    difficulty=difficulty,
                    custom_topic=custom_topic,
                    api_key=api_key
                )
                for _ in range(target_count)
            ]
            for fut in as_completed(futures):
                try:
                    res = fut.result()
                    if res:
                        questions.append(res)
                except Exception as e:
                    print(f"Parallel CA generation worker error: {e}")
    else:
        q = generate_single_dynamic_ca_question(
            month=month,
            subject=subject,
            difficulty=difficulty,
            custom_topic=custom_topic,
            api_key=api_key
        )
        if q:
            questions.append(q)

    # Fallback padding from verified monthly magazines if AI returns fewer than requested
    if len(questions) < target_count and os.path.exists(CA_DATA_PATH):
        try:
            with open(CA_DATA_PATH, "r", encoding="utf-8") as f:
                curated_ca = json.load(f)
            
            pool = curated_ca
            if subject and subject.lower() != "all":
                pool = [q for q in curated_ca if subject.lower() in (q.get("subject") or "").lower()]
                if not pool:
                    pool = curated_ca

            if custom_topic:
                tokens = [t.strip().lower() for t in custom_topic.split(",") if t.strip()]
                t_matches = [
                    q for q in pool
                    if any(t in (q.get("sub_topic") or "").lower() or t in (q.get("question_text") or "").lower() for t in tokens)
                ]
                if t_matches:
                    pool = t_matches

            existing_ids = {q.get("id") for q in questions}
            remaining_pool = [q for q in pool if q.get("id") not in existing_ids]
            random.shuffle(remaining_pool)
            needed = target_count - len(questions)
            questions.extend(remaining_pool[:needed])
        except Exception as err:
            print(f"Could not load fallback CA questions: {err}")

    if save_to_disk and questions:
        try:
            existing = []
            if os.path.exists(CA_DATA_PATH):
                with open(CA_DATA_PATH, "r", encoding="utf-8") as f:
                    existing = json.load(f)
            
            existing_ids = {item["id"] for item in existing if "id" in item}
            for q in questions:
                if q["id"] not in existing_ids:
                    existing.append(q)
                    existing_ids.add(q["id"])

            with open(CA_DATA_PATH, "w", encoding="utf-8") as f:
                json.dump(existing, f, indent=2, ensure_ascii=False)
            print(f"Successfully saved {len(questions)} dynamic CA questions. Total pool: {len(existing)}")
        except Exception as err:
            print(f"Could not persist questions to CA JSON: {err}")

    return questions
