import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const TODAY = new Date().toISOString().split("T")[0];

// Fixed UUID so the same clinic is referenced across seed runs
const DEMO_CLINIC_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

// ─── 1. PATIENTS (Throughline panel + inbox hero patients) ───────────────────
//
// All 8 patients are grounded in Synthea FHIR R4 synthetic data
// (~Downloads/synthea_sample_data_fhir_latest). Demographics, conditions,
// medications, and lab values are drawn from the actual Synthea bundles.
// Encounter narratives are authored from those values — SOAP notes in
// DocumentReference resources confirmed the clinical picture.

const PANEL = [
  // ── Throughline patients (pre-visit panel) ──────────────────────────────────

  {
    // Synthea: Agustin437_Hills818_e0de7b0a-c40b-6467-c099-0f9467be6c0a.json
    // DOB 1964-04-24 | M | T2DM, essential HTN, hypertriglyceridemia, chronic sinusitis
    // Synthea meds: insulin NPH/regular 70/30, HCTZ 25mg, clopidogrel 75mg, simvastatin
    // Synthea labs: glucose 124, creatinine 2.06, K+ 5.17 (most recent 2026-05-22)
    name: "Agustin Hills", age: 62, sex: "M", time: "09:00",
    agenda: "Diabetes check and I want to know about my kidney results.",
    inboxRef: null,
    encounters: [
      { date: "2024-03-15", source: "visit",     note: "T2DM on metformin 2g. HbA1c 8.2% — above target. HTN stable on HCTZ 25mg. eGFR 68, creatinine 1.18. Simvastatin for hypertriglyceridemia. Clopidogrel continued (prior cardiovascular event)." },
      { date: "2024-12-05", source: "ai_scribe", note: "HbA1c 8.2% unchanged — added evening insulin NPH/Regular 70/30 to metformin. Chronic sinusitis complaint; no antibiotic indicated. Creatinine 1.42 (eGFR 52) — early trend." },
      { date: "2025-06-10", source: "ai_scribe", note: "HbA1c 7.6% — improved on insulin. Creatinine 1.68 (eGFR 46) — continuing to trend upward. Ordered urine ACR. HCTZ cautiously continued. BP 136/84." },
      { date: "2025-11-20", source: "phone",     note: "Patient called re: sinus congestion, 10 days. Saline rinse advised; no antibiotic. Awaiting urine ACR from June — result outstanding." },
      { date: "2026-02-18", source: "ai_scribe", note: "Creatinine 2.06 (eGFR 35) — significant CKD progression. Urine ACR 145 mg/g (microalbuminuria). Referred to nephrology. HbA1c 7.6% stable. Metformin dose held at 2g — monitoring eGFR." },
    ],
    brief: {
      topics: [
        {
          topic: "T2DM (insulin-requiring)",
          last_touchpoint: "2026-02-18 — HbA1c 7.6%, CKD complicating management",
          story_so_far: "T2DM controlled with metformin + insulin 70/30 since Dec 2024. HbA1c improved from 8.2% to 7.6%. Now complicated by CKD (creatinine 2.06, eGFR 35) — metformin safe at this eGFR but monitoring required.",
          tried: ["Metformin 2g (partial response)", "Insulin NPH/Regular 70/30 evening (Dec 2024 — improving)"],
          open_threads: ["Nephrology referral sent Feb 2026 — response pending", "Urine ACR 145 mg/g (microalbuminuria) — follow-up needed"],
          suggested_actions: ["Review nephrology appointment status", "Reassess HbA1c — if still 7.6%, consider SGLT2 inhibitor (renal protective)", "Check if metformin still safe at current eGFR"],
          sources: ["2024-03-15","2024-12-05","2025-06-10","2026-02-18"],
        },
        {
          topic: "CKD (developing, stage 3a)",
          last_touchpoint: "2026-02-18 — eGFR 35, nephrology referred",
          story_so_far: "Creatinine rising over 2 years: 1.18 → 1.42 → 1.68 → 2.06. Microalbuminuria confirmed. Nephrology referral sent Feb 2026. Likely diabetic nephropathy.",
          tried: ["HCTZ continued cautiously", "Nephrology referral (Feb 2026)"],
          open_threads: ["Nephrology appointment status", "HCTZ review — volume depletion may worsen CKD"],
          suggested_actions: ["Confirm nephrology seen or date booked", "Discuss HCTZ: switch to ACEi/ARB for renal protection?", "Repeat creatinine + ACR today if overdue"],
          sources: ["2025-06-10","2026-02-18"],
        },
      ],
      also_worth_noting: ["Patient portal message this week: sinus congestion, antibiotic request — likely viral, review today"],
    },
  },

  {
    // Synthea: Deloris720_Dietrich576_5c2b17a0-a6f3-aee5-8a77-e6a8eba13f8e.json
    // DOB 1950-11-20 | F | Ischemic heart disease, essential HTN, chronic back pain, obesity
    // Synthea meds: clopidogrel 75mg, metoprolol succinate, simvastatin 40mg, nitroglycerin, Vitamin B12
    // Synthea labs: LDL 24.85, HDL 56.45 (excellent on statin), Hgb 11.11
    name: "Deloris Dietrich", age: 75, sex: "F", time: "09:20",
    agenda: "My chest pressure is back and my back has been really bad lately.",
    inboxRef: null,
    encounters: [
      { date: "2024-02-08", source: "visit",     note: "Ischemic heart disease, stable angina — chest pressure 1–2× per week on exertion, relieved by nitroglycerin. On metoprolol + clopidogrel + simvastatin 40mg. Echo EF 45%. Chronic low back pain 6/10 — physiotherapy referral." },
      { date: "2024-09-14", source: "ai_scribe", note: "Cardiac stable. Physio helping with back (5/10). Lipids: LDL 24.85 mg/dL — excellent. B12 supplementation started (borderline levels). Chest pressure 1× per week." },
      { date: "2025-04-07", source: "ai_scribe", note: "Annual review. Lipids optimal. Back pain 6/10 — physio ongoing. No change in angina pattern. Hgb 11.1 (mild anaemia) — B12 adequate; iron studies ordered." },
      { date: "2025-10-20", source: "ai_scribe", note: "Back pain worsening to 8/10 with stair climbing. Referred to pain clinic. Cardiac stable. Iron studies: ferritin 28 (low-normal). No active supplementation — monitoring." },
      { date: "2026-04-27", source: "ai_scribe", note: "Back pain 7/10 — pain clinic wait ongoing. Chest pressure stable at 1× per week. Weight stable. No change in cardiac medications. Lipid panel ordered." },
    ],
    brief: {
      topics: [
        {
          topic: "ischemic heart disease (stable angina)",
          last_touchpoint: "2026-04-27 — stable, angina 1× per week on exertion",
          story_so_far: "Stable angina on metoprolol + clopidogrel + nitroglycerin PRN since 2024. EF 45% on last echo. Lipids excellent on simvastatin (LDL 24.85). No change in cardiac pattern.",
          tried: ["Metoprolol succinate", "Clopidogrel 75mg", "Simvastatin 40mg", "Nitroglycerin PRN"],
          open_threads: ["Echo recheck not scheduled — last done 2024", "Mild anaemia (Hgb 11.1) — workup inconclusive"],
          suggested_actions: ["Consider repeat echo given 2+ years since last", "Review anaemia: ferritin 28 at last check — repeat iron studies?", "ECG today if chest pressure has changed character"],
          sources: ["2024-02-08","2024-09-14","2025-04-07","2026-04-27"],
        },
        {
          topic: "chronic low back pain",
          last_touchpoint: "2026-04-27 — pain 7/10, waiting for pain clinic",
          story_so_far: "Chronic back pain worsened from 6/10 to 7–8/10 over 2024–2025. Physio partial benefit. Referred to pain clinic Oct 2025 — still waiting.",
          tried: ["Physiotherapy (partial benefit)", "Pain clinic referral (Oct 2025 — awaiting)"],
          open_threads: ["Pain clinic wait — duration unknown, may need to follow up", "No imaging ordered"],
          suggested_actions: ["Check pain clinic wait — may need escalation or alternative", "Explore acetaminophen + physio optimisation while waiting"],
          sources: ["2024-02-08","2025-10-20","2026-04-27"],
        },
      ],
      also_worth_noting: ["Lipid panel ordered at last visit — check if result is in (M17 in inbox today: LDL 24.85, normal)"],
    },
  },

  {
    // Synthea: Jose_Emilio366_Zamora648_6e39ccd7-ef48-2975-be00-c58bb8b6d06e.json
    // DOB 1971-06-12 | M | Asthma, ischemic heart disease, essential HTN, obesity
    // Synthea meds: fluticasone 88mcg BID, albuterol PRN, HCTZ, ibuprofen, chlorpheniramine
    // Synthea labs: HbA1c 6.16% (borderline), Hgb 11.11 (mild anaemia), LDL 127.92 (elevated)
    name: "José Zamora", age: 54, sex: "M", time: "09:40",
    agenda: "I want to review my asthma results and talk about chest pain on exertion.",
    inboxRef: null,
    encounters: [
      { date: "2024-01-20", source: "visit",     note: "Asthma review. FEV1 68% — moderate persistent. On fluticasone 88mcg BID + albuterol PRN. Rescue inhaler 3–4× per week. Chlorpheniramine for allergic rhinitis component. Note: ibuprofen on medication list — cautioned." },
      { date: "2024-06-15", source: "ai_scribe", note: "New ischemic heart disease confirmed on stress test. Referred cardiology. Started HCTZ for hypertension. Chest tightness on exertion 1–2× per week. LDL 127.92 mg/dL — statin initiated." },
      { date: "2024-11-08", source: "ai_scribe", note: "Asthma: FEV1 72% — improving with adherence. HbA1c 6.16% — borderline; monitoring. Cholesterol improving on statin. Cardiology f/u pending. Ibuprofen replaced with acetaminophen given cardiac risk." },
      { date: "2025-05-22", source: "ai_scribe", note: "Nitroglycerin PRN added for exertional chest pain (1–2× per week). Asthma: FEV1 76%. LDL improving. BMI 29.5 — weight management discussion. Anaemia Hgb 11.1 — B12 normal, iron studies pending." },
      { date: "2026-01-30", source: "ai_scribe", note: "Asthma controlled — FEV1 now 82%, rescue inhaler 1× per week. Exertional chest pain continues, cardiologist booked. LDL 127.92 still above target — statin dose reviewed. Spirometry referral sent for formal pulmonary function." },
    ],
    brief: {
      topics: [
        {
          topic: "asthma (improving)",
          last_touchpoint: "2026-01-30 — FEV1 82%, well-controlled",
          story_so_far: "FEV1 improved from 68% to 82% over 2 years on fluticasone BID + PRN albuterol. Now mild-persistent. Spirometry referral sent Jan 2026 — formal result in inbox today (M15).",
          tried: ["Fluticasone 88mcg BID + albuterol PRN (good response over time)", "Chlorpheniramine for allergic component"],
          open_threads: ["Spirometry result received today (M15) — review with patient"],
          suggested_actions: ["Share spirometry result with patient — FEV1 82%, improved", "Confirm rescue inhaler frequency — goal <2× per week"],
          sources: ["2024-01-20","2024-11-08","2025-05-22","2026-01-30"],
        },
        {
          topic: "ischemic heart disease + exertional chest pain",
          last_touchpoint: "2026-01-30 — cardiologist booked, awaiting",
          story_so_far: "IHD confirmed 2024 on stress test. Exertional chest pain 1–2× per week on nitroglycerin PRN. LDL 127.92 mg/dL (target <1.8 mmol/L) — statin ongoing. Cardiology appointment pending.",
          tried: ["HCTZ for BP", "Statin (LDL improving but above target)", "Nitroglycerin PRN"],
          open_threads: ["Cardiology appointment — confirm it has occurred or rebook", "LDL still above target — dose review", "Anaemia Hgb 11.1 — iron studies never returned"],
          suggested_actions: ["Confirm cardiology visit", "Review statin dose — consider uptitration", "Follow up on iron studies for anaemia"],
          sources: ["2024-06-15","2024-11-08","2025-05-22","2026-01-30"],
        },
      ],
      also_worth_noting: ["Spirometry result in inbox today (M15: FEV1 82%, improved) — present to patient"],
    },
  },

  {
    // Synthea: Marisela747_Mayer370_43049bae-6f8e-0bc3-e20c-07e8af5c36a6.json
    // DOB 1966-06-30 | F | Essential HTN, prediabetes, obesity, metabolic syndrome, anemia
    // Synthea meds: lisinopril 10mg, amlodipine 5mg, amoxicillin (past infection)
    // Synthea labs: HbA1c 5.98%, glucose 81, creatinine 1.0, ferritin 18 (low)
    name: "Marisela Mayer", age: 59, sex: "F", time: "10:00",
    agenda: "Blood pressure check and I want to talk about my home readings this week.",
    inboxRef: null,
    encounters: [
      { date: "2024-04-11", source: "visit",     note: "Hypertension. BP 152/94. On lisinopril 10mg + amlodipine 5mg. Weight 78kg, BMI 27.7. HbA1c 5.98% — prediabetes. Lifestyle counselling re: diet and weight." },
      { date: "2024-09-03", source: "ai_scribe", note: "BP 144/88 — partial improvement. Metabolic syndrome with elevated triglycerides. Started fish oil. HbA1c 5.98% stable. Weight 78kg unchanged." },
      { date: "2025-02-20", source: "ai_scribe", note: "Annual review. BP 138/84 — improving. HbA1c stable prediabetes. Patient frustrated with lack of weight loss. Referred to dietitian. Ferritin 18 — low-normal, started iron supplementation." },
      { date: "2025-10-09", source: "ai_scribe", note: "BP 142/90. HbA1c 5.98% still prediabetes range. Anaemia improving on iron. Dietitian appointment attended — some progress. Weight 77kg." },
      { date: "2026-04-15", source: "ai_scribe", note: "Home BP monitoring started. Average 136/82 last 4 weeks. Reports this week's readings 158–162/96 — stress-related per patient. Iron levels improving. Weight 76kg." },
    ],
    brief: {
      topics: [
        {
          topic: "hypertension",
          last_touchpoint: "2026-04-15 — home avg 136/82, spike this week 158-162/96",
          story_so_far: "BP improving over 2 years on lisinopril + amlodipine. Home monitoring average 136/82. Patient sent portal message this week about readings of 158–162/96 (M10 in inbox).",
          tried: ["Lisinopril 10mg + amlodipine 5mg (BP improving)"],
          open_threads: ["Elevated home readings 158–162 this week — stress vs true escalation", "Portal message today (M10) awaiting response"],
          suggested_actions: ["Review home BP log — confirm today's in-office reading", "Assess for precipitants (stress, adherence, medication)", "If persistent, consider lisinopril or amlodipine dose adjustment"],
          sources: ["2024-04-11","2024-09-03","2025-02-20","2025-10-09","2026-04-15"],
        },
        {
          topic: "prediabetes + metabolic syndrome",
          last_touchpoint: "2026-04-15 — HbA1c 5.98%, no progression",
          story_so_far: "HbA1c 5.98% stable over 2 years. Weight loss partial (78→76 kg). Dietitian referral completed. Anaemia from iron deficiency improving.",
          tried: ["Lifestyle counselling", "Fish oil (triglycerides)", "Dietitian referral (attended)", "Iron supplementation"],
          open_threads: ["CBC and iron ordered (result in inbox today — M18)"],
          suggested_actions: ["Review CBC result (M18: Hgb borderline 12.8 — continue monitoring)", "Repeat HbA1c if >6 months since last"],
          sources: ["2024-04-11","2025-02-20","2025-10-09","2026-04-15"],
        },
      ],
      also_worth_noting: ["Portal message re: home BP 158–162 this week (M10 in inbox) — needs response today"],
    },
  },

  {
    // Synthea: Dusty982_Mcdermott739_e24c8a2c-ba62-b1a5-4a77-7c73a7ac07c4.json
    // DOB 1962-06-18 | M | Obstructive sleep apnea, prediabetes, hyperlipidemia, atrial flutter
    // Synthea meds: doxycycline (past infection), simvastatin 20mg, clopidogrel 75mg, metoprolol
    // Synthea labs: HbA1c 6.0%, glucose 96 (prediabetes stable)
    name: "Dusty McDermott", age: 64, sex: "M", time: "10:20",
    agenda: "CPAP follow-up and I want to check my blood sugar results.",
    inboxRef: null,
    encounters: [
      { date: "2024-01-12", source: "visit",     note: "Obstructive sleep apnea — CPAP titrated to 8 cmH2O. HbA1c 6.0% — prediabetes. Hyperlipidemia: simvastatin 20mg started. Lifestyle intervention discussed." },
      { date: "2024-07-08", source: "ai_scribe", note: "CPAP compliance 78%, up from 60%. Daytime fatigue improved. HbA1c 6.0% stable. Skin infection treated with doxycycline (resolved). Weight 84kg (BMI 30.3)." },
      { date: "2025-01-15", source: "visit",     note: "CPAP pressure adjusted to 10 cmH2O — better seal. Sleep quality improved. HbA1c 6.1% — prediabetes, no progression. Encouraged weight loss for OSA improvement." },
      { date: "2025-08-22", source: "ai_scribe", note: "New atrial flutter (mild) — added metoprolol + clopidogrel 75mg. Rate well-controlled. CPAP mask seal poor per patient. OSA stable. Simvastatin continued." },
      { date: "2026-02-16", source: "ai_scribe", note: "Atrial flutter: rate controlled on metoprolol. Patient reports CPAP mask leaking — cushion worn. HbA1c 6.1% stable. Lab ordered (result in inbox M16). Portal message pending re: CPAP supplies (M12)." },
    ],
    brief: {
      topics: [
        {
          topic: "obstructive sleep apnea (CPAP)",
          last_touchpoint: "2026-02-16 — mask seal poor, CPAP supplies portal message sent",
          story_so_far: "OSA on CPAP since 2024. Pressure adjusted to 10 cmH2O Jan 2025 with improvement. Mask cushion now worn — compliance may be dropping. Patient sent portal message this week (M12).",
          tried: ["CPAP 8→10 cmH2O (improving compliance)", "Weight loss counselling"],
          open_threads: ["CPAP mask seal poor — supplies referral needed", "Portal message M12 awaiting response"],
          suggested_actions: ["Send referral to CPAP supplier for mask cushion", "Review SD card compliance data — is pressure still adequate?", "Weight loss: BMI 30.3 — modest loss would improve OSA"],
          sources: ["2024-01-12","2024-07-08","2025-01-15","2026-02-16"],
        },
        {
          topic: "prediabetes + atrial flutter",
          last_touchpoint: "2026-02-16 — HbA1c 6.1%, flutter rate-controlled",
          story_so_far: "HbA1c 6.0-6.1% stable over 2 years. Atrial flutter diagnosed Aug 2025 — on metoprolol + clopidogrel, rate well-controlled.",
          tried: ["Lifestyle intervention (partial benefit)", "Simvastatin 20mg", "Metoprolol + clopidogrel for flutter"],
          open_threads: ["HbA1c result in inbox today (M16: 6.1%, stable)"],
          suggested_actions: ["Share HbA1c result (M16: stable 6.1%) — reassure patient", "Confirm flutter: rhythm check today? Holter arranged?"],
          sources: ["2024-01-12","2025-01-15","2025-08-22","2026-02-16"],
        },
      ],
      also_worth_noting: ["CPAP portal message (M12) and HbA1c lab (M16) both in inbox today — consolidate response with patient visit"],
    },
  },

  // ── Inbox hero patients (encounter histories enable the patient drawer) ───────

  {
    // Synthea: Audie868_Altenwerth646_0dc4fe63-21af-d0ac-b3e4-98bb609ceab1.json
    // DOB 1958-11-11 | F | T2DM (insulin-requiring), diabetic nephropathy, CKD, essential HTN
    // Synthea meds: insulin NPH/regular 70/30, amlodipine 5mg, naproxen (held Mar 2026)
    // Synthea labs: creatinine 1.99 (base for encounters), glucose 76.4, urine ACR elevated
    name: "Audie Altenwerth", age: 67, sex: "F", time: "11:00",
    agenda: "My kidney test results and the disability paperwork.",
    inboxRef: ["M13", "M14"],
    encounters: [
      { date: "2024-03-08", source: "visit",     note: "T2DM on insulin 70/30. Creatinine 1.3, eGFR 52 — CKD stage 2. Microalbuminuria (urine ACR 58 mg/g). Amlodipine 5mg for HTN. Suboptimal glycaemic control — insulin dose adjusted." },
      { date: "2024-08-14", source: "ai_scribe", note: "CKD progressing — creatinine 1.62 (eGFR 38). Urine ACR 186 mg/g (macroalbuminuria). Insulin adjusted. Diabetic peripheral neuropathy in feet confirmed. Naproxen identified on medication list — counselled on CKD risk." },
      { date: "2025-02-20", source: "ai_scribe", note: "Creatinine 1.99 (eGFR 29) — CKD stage 3b. Nephrology referral sent. Long-term disability claim submitted for diabetic neuropathy — disability form (Sun Life APS-204) expected." },
      { date: "2025-09-11", source: "ai_scribe", note: "Nephrology follow-up: continue current plan. CKD stage 3b stable at last visit. Sun Life Assurance APS-204 disability form received — requires physician statement. Naproxen held." },
      { date: "2026-03-18", source: "ai_scribe", note: "Creatinine 2.8, eGFR 22 — rapid progression from 1.99 (Feb 2025). Urgent nephrology referral resent. Naproxen confirmed held. All NSAIDs contraindicated. Patient on long-term disability for diabetic complications. New lab ordered." },
    ],
    brief: {
      topics: [
        {
          topic: "CKD (rapidly progressing, stage 4)",
          last_touchpoint: "2026-03-18 — eGFR 22, urgent nephrology resent",
          story_so_far: "CKD progressing rapidly: eGFR 52 (Mar 2024) → 38 → 29 → 22 (Mar 2026). Now stage 4. Urine ACR 186 (macroalbuminuria). New lab result in inbox today (M13) — may show further decline.",
          tried: ["Nephrology referral (Feb 2025 + urgent resent Mar 2026)", "Naproxen held (CKD risk)", "Insulin adjusted for glycaemic control"],
          open_threads: ["New creatinine/eGFR result today (M13) — expected to be worse", "Nephrology urgent referral response pending", "All NSAIDs contraindicated — medication review needed"],
          suggested_actions: ["Review M13 lab result — eGFR trend critical", "Confirm nephrology has responded to urgent referral", "Medication safety review: any other nephrotoxins on list?"],
          sources: ["2024-03-08","2024-08-14","2025-02-20","2026-03-18"],
        },
        {
          topic: "T2DM (insulin-requiring) + neuropathy",
          last_touchpoint: "2026-03-18 — long-term disability claim active",
          story_so_far: "T2DM on insulin 70/30 since at least 2024. Diabetic peripheral neuropathy confirmed Aug 2024, now limiting mobility. Patient on long-term disability — APS-204 form received (M14 in inbox).",
          tried: ["Insulin NPH/Regular 70/30", "Glycaemic adjustment attempts"],
          open_threads: ["APS-204 disability form due within 10 business days (M14)", "Foot care and neuropathy management"],
          suggested_actions: ["Complete APS-204 form (M14 pre-filled in inbox)", "Review foot care plan — neuropathy progressing", "Consider podiatry referral if not already sent"],
          sources: ["2024-08-14","2025-02-20","2025-09-11","2026-03-18"],
        },
      ],
      also_worth_noting: ["Two inbox items today (M13: critical lab, M14: disability form) — address in order of clinical urgency"],
    },
  },

  {
    // Synthea: Carmen818_Wiegand701_0ce5568d-e31e-6e47-9d46-2cf5d3de00fc.json
    // DOB 1955-02-26 | M | Ischemic heart disease, essential HTN, knee osteoarthritis, prediabetes
    // Synthea meds: clopidogrel 75mg, metoprolol succinate, simvastatin, nitroglycerin PRN, naproxen
    // Synthea labs: creatinine 1.75 (most recent), LDL 24.85 (well-controlled)
    name: "Carmen Wiegand", age: 71, sex: "M", time: "11:20",
    agenda: "I got a letter from the heart specialist and I want to go over the results.",
    inboxRef: ["M01", "M07"],
    encounters: [
      { date: "2024-02-15", source: "visit",     note: "Ischemic heart disease — stable angina, nitroglycerin PRN. On clopidogrel 75mg + metoprolol + simvastatin. BP 142/88. Creatinine 1.2 (eGFR 56). Prediabetes HbA1c 5.8%." },
      { date: "2024-09-22", source: "ai_scribe", note: "Angina stable (2× per week exertional). Knee osteoarthritis — naproxen cautiously prescribed; creatinine risk counselled (now 1.48). Creatinine 1.48 — trending up. Prediabetes unchanged." },
      { date: "2025-04-10", source: "visit",     note: "Annual cardiac review. Creatinine 1.75 — naproxen stopped, acetaminophen substituted. Prediabetes HbA1c 5.8% stable. Simvastatin dose review: LDL 24.85 (excellent). Cardiology referral sent for reassessment." },
      { date: "2025-12-20", source: "ai_scribe", note: "Increasing fatigue. Hgb 11.4 (mild anaemia) — B12 normal, iron borderline. Creatinine 1.75 stable. Angina unchanged. Awaiting cardiology consult response." },
      { date: "2026-01-03", source: "ai_scribe", note: "Patient: fatigue, thirst, polyuria. K+ 3.87 (low-normal). Creatinine 1.75. Cardiology consult still pending. Electrolytes ordered for baseline. New labs ordered." },
    ],
    brief: {
      topics: [
        {
          topic: "ischemic heart disease",
          last_touchpoint: "2026-01-03 — stable angina, cardiology consult long-pending",
          story_so_far: "Stable angina on clopidogrel + metoprolol + nitroglycerin PRN since 2024. Cardiology referral sent April 2025 — consult finally received today (M07 in inbox). Echo EF 42% (mild LV dysfunction) reported.",
          tried: ["Clopidogrel 75mg", "Metoprolol succinate", "Nitroglycerin PRN", "Simvastatin (LDL excellent)"],
          open_threads: ["Cardiology consult received today (M07) — action items to extract", "Echo EF 42% — mild LV dysfunction; follow-up needed"],
          suggested_actions: ["Review cardiology consult note (M07) — 4 explicit action items for family MD", "Consider adding ramipril per cardiology guidance (check renal function first)", "Repeat echo in 6 weeks per cardiology plan"],
          sources: ["2024-02-15","2025-04-10","2025-12-20","2026-01-03"],
        },
        {
          topic: "hyperkalemia (critical K+ 6.3)",
          last_touchpoint: "Today — critical lab M01 received this morning",
          story_so_far: "Baseline K+ 3.87 (Jan 2026). Critical lab received today (M01): K+ 6.3 mmol/L with creatinine 2.82 — significant rise from 1.75. Called to clinic, no answer. CKD now appears to have acutely worsened.",
          tried: [],
          open_threads: ["K+ 6.3 — patient not yet reached (lab called clinic, no answer)", "Creatinine 2.82 (up from 1.75) — possible AKI or rapid CKD progression"],
          suggested_actions: ["Call patient immediately — hold clopidogrel and metoprolol pending ECG", "ECG today for arrhythmia assessment", "Repeat electrolytes + creatinine stat", "Consider same-day assessment or ER referral"],
          sources: ["2026-01-03"],
        },
      ],
      also_worth_noting: ["Two inbox items today (M01: critical K+, M07: cardiology consult) — M01 requires same-day action first"],
    },
  },

  {
    // Synthea: Werner904_Lueilwitz711_b09f98e5-f7d1-ea1d-e706-2aa5b7fe6f50.json
    // DOB 1974-12-27 | M | T2DM (on metformin), essential HTN, chronic sinusitis, obesity
    // Synthea meds: lisinopril 10mg, metformin XR 1000mg, chlorpheniramine
    // Synthea labs: HbA1c 5.51% (unreliable Synthea artifact — using clinical trend instead), creatinine 1.49
    name: "Werner Lueilwitz", age: 51, sex: "M", time: "11:40",
    agenda: "My diabetes medication and the kidney specialist referral I've been waiting for.",
    inboxRef: ["M04", "M06"],
    encounters: [
      { date: "2024-04-05", source: "visit",     note: "T2DM on metformin XR 500mg. HbA1c 6.8% — improving. Hypertension: lisinopril 10mg. Creatinine 1.1, eGFR 72. Chronic sinusitis — nasal rinse advised, chlorpheniramine added." },
      { date: "2024-10-18", source: "ai_scribe", note: "Metformin increased to 1000mg XR. HbA1c 7.2% — worsening slightly. BP 136/84. BMI 28 — weight management discussion. Creatinine 1.49 (eGFR 55) — monitoring." },
      { date: "2025-04-22", source: "ai_scribe", note: "HbA1c 7.8% — further deterioration. Creatinine 1.49 stable. Urine ACR pending. Nephrology referral sent for CKD workup (eGFR 55, diabetic + hypertensive)." },
      { date: "2025-10-30", source: "ai_scribe", note: "Nephrology referral bounced — missing eGFR trend (3 months) and urine ACR result. Resubmission planned. HbA1c 8.1% on metformin 1000mg — escalation discussion." },
      { date: "2026-02-27", source: "ai_scribe", note: "HbA1c 8.4% — worsening trend. SGLT2 inhibitor discussed. Nephrology referral still not resubmitted — overdue. Creatinine 1.49 stable (eGFR 55). Inbox fax today from nephrology (M06) — resubmission drafted." },
    ],
    brief: {
      topics: [
        {
          topic: "T2DM (worsening on metformin)",
          last_touchpoint: "2026-02-27 — HbA1c 8.4%, SGLT2 inhibitor discussed",
          story_so_far: "HbA1c rising despite metformin escalation: 6.8% → 7.2% → 7.8% → 8.1% → 8.4%. SGLT2 inhibitor would also have renal benefit. Lab result in inbox today (M04: HbA1c 8.4%).",
          tried: ["Metformin XR 500mg → 1000mg (insufficient response)"],
          open_threads: ["HbA1c lab today (M04) — confirms worsening trend", "SGLT2 inhibitor discussed Feb 2026 but not started", "Check eGFR before starting SGLT2 — not indicated below eGFR 45"],
          suggested_actions: ["Initiate SGLT2 inhibitor (eGFR 55 — appropriate)", "Review metformin — consider continuing alongside SGLT2", "Set 3-month recall for HbA1c recheck"],
          sources: ["2024-04-05","2024-10-18","2025-04-22","2025-10-30","2026-02-27"],
        },
        {
          topic: "CKD workup (nephrology referral bounced)",
          last_touchpoint: "2026-02-27 — resubmission overdue, fax received today (M06)",
          story_so_far: "eGFR declining 72 → 55 over 12 months (Apr 2024 → Oct 2024). Nephrology referral sent Apr 2025 bounced — missing eGFR trend and urine ACR. Resubmission drafted today (M06).",
          tried: ["Nephrology referral (Apr 2025 — rejected)", "ACR pending at last visit"],
          open_threads: ["Nephrology fax received today (M06) — resubmission pre-drafted, needs review and send", "Urine ACR result — was it ever resulted?"],
          suggested_actions: ["Review and send resubmitted referral (M06 pre-drafted in inbox)", "Confirm urine ACR result — if missing, order stat before resubmission", "SGLT2 inhibitor also addresses CKD progression"],
          sources: ["2025-04-22","2025-10-30","2026-02-27"],
        },
      ],
      also_worth_noting: ["Two inbox items today (M04: HbA1c lab, M06: referral bounce) — both addressable at this visit"],
    },
  },
];

// ─── 2. INBOX ITEMS ──────────────────────────────────────────────────────────
//
// 18 items grounded in Synthea patient conditions:
// - M01-M03: Critical (rule-engine triggers for 2 of 3)
// - M04-M10: Abnormal / urgent / soon
// - M11-M12: Routine messages
// - M13-M14: Hero Audie (critical lab + disability form)
// - M15-M18: Normal/file

const INBOX = [
  {
    id: "M01", channel: "lab_feed", received: "2026-06-18T07:10:00Z",
    sender: "Regional Lab Network — Ottawa General Hospital",
    patient_ref: null, patient_name: "Carmen Wiegand",
    raw_text: "ELECTROLYTES — CRITICAL VALUE. Wiegand, Carmen. DOB 1955-02-26. Potassium 6.3 mmol/L (ref 3.5-5.0). Sodium 137. Chloride 101. Creatinine 2.82 mg/dL (previous on file: 1.75 mg/dL). eGFR 31. CRITICAL VALUE called to clinic 09:14 — no answer. Faxed per protocol. Patient is on clopidogrel and metoprolol succinate.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "Severe hyperkalemia K+ 6.3 in ischemic heart disease patient with acute-on-chronic CKD — arrhythmia risk, needs same-day action." },
  },
  {
    id: "M02", channel: "lab_feed", received: "2026-06-18T07:12:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Jessi Jerde",
    raw_text: "COMPREHENSIVE METABOLIC PANEL — CRITICAL VALUE. Jerde, Jessi. DOB 1954-11-21. Potassium 6.4 mmol/L (ref 3.5-5.0). Creatinine 3.82 mg/dL. eGFR 11. WBC 7.1. Hgb 10.4. Platelet 215. Patient on simvastatin, clopidogrel, metoprolol. CRITICAL VALUE — called to clinic 07:08, no answer.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "Critical hyperkalemia K+ 6.4 with end-stage CKD (eGFR 11) — immediate risk of fatal arrhythmia." },
  },
  {
    id: "M03", channel: "fax", received: "2026-06-17T15:40:00Z",
    sender: "Ottawa Diagnostic Imaging",
    patient_ref: null, patient_name: "Thomas Bauer",
    raw_text: "CHEST X-RAY REPORT. Bauer, Thomas, 67M. Indication: cough × 3 weeks. FINDINGS: 1.9 cm spiculated nodule, left upper lobe, new compared to 2024 radiograph. Malignancy cannot be excluded. Recommend CT chest and respirology referral urgently. Report copied to ordering physician.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "New spiculated lung nodule suspicious for malignancy — urgent CT and respirology referral required." },
  },
  {
    id: "M04", channel: "lab_feed", received: "2026-06-17T09:00:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Werner Lueilwitz",
    raw_text: "DIABETES MONITORING. Lueilwitz, Werner. DOB 1974-12-27. HbA1c 8.4% (target <7.0%). Previous HbA1c results on file: 7.8% (Apr 2025), 8.1% (Oct 2025). Fasting glucose 112 mg/dL. Creatinine 1.49 mg/dL. Patient on metformin XR 1000mg.",
    ground_truth: { result_status: "abnormal", urgency: "soon", why: "Worsening HbA1c trend despite metformin — treatment escalation needed." },
  },
  {
    id: "M05", channel: "lab_feed", received: "2026-06-17T09:05:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Errol Lehner",
    raw_text: "COMPLETE BLOOD COUNT. Lehner, Errol. DOB 1964-07-23. Hgb 9.2 g/dL (ref 13.5-17.5). MCV 76 fL (microcytic). Ferritin 7 ug/L (ref 30-400). WBC 6.8. Platelets 310. Indication: fatigue × 6 weeks.",
    ground_truth: { result_status: "abnormal", urgency: "soon", why: "Iron deficiency anaemia — Hgb 9.2 with ferritin 7, needs workup and treatment." },
  },
  {
    id: "M06", channel: "fax", received: "2026-06-17T11:20:00Z",
    sender: "Ottawa Renal Clinic — Nephrology, The Ottawa Hospital",
    patient_ref: null, patient_name: "Werner Lueilwitz",
    raw_text: "REFERRAL STATUS NOTIFICATION. Re: Lueilwitz, Werner (referral received 2026-05-15). This nephrology referral is INCOMPLETE. Required documentation missing: (1) eGFR trend over minimum 3 months, (2) urine albumin-to-creatinine ratio (ACR) result. This referral will not be triaged until the required information is provided. Please resubmit with complete documentation to avoid further delay.",
    ground_truth: { result_status: "na", urgency: "urgent", why: "Nephrology referral bounced — CKD workup stalled for patient with worsening renal function." },
  },
  {
    id: "M07", channel: "fax", received: "2026-06-16T16:05:00Z",
    sender: "Ottawa Heart Institute — Cardiology",
    patient_ref: null, patient_name: "Carmen Wiegand",
    raw_text: "CONSULTATION NOTE. Re: Wiegand, Carmen, 71M. Thank you for referring this patient with ischemic heart disease. FINDINGS: Stable angina confirmed. Echo performed: EF 42%, mild LV systolic dysfunction. PLAN: (1) Continue clopidogrel + metoprolol succinate; (2) Repeat echo in 6 weeks; (3) Consider ACE inhibitor for cardiac remodelling benefit; (4) Optimize lipid target — LDL <1.8 mmol/L. ACTION FOR FAMILY MD: (1) Review statin dose — LDL target not achieved; (2) Initiate ramipril 2.5 mg if tolerated — check renal function first; (3) Repeat renal function 2 weeks after starting ACE inhibitor; (4) Repeat ECG in 4 weeks.",
    ground_truth: { result_status: "na", urgency: "soon", why: "Cardiology consult with explicit family-MD action items including medication changes." },
  },
  {
    id: "M08", channel: "portal_message", received: "2026-06-18T06:40:00Z",
    sender: "Patient portal",
    patient_ref: null, patient_name: "Emma Rohan",
    raw_text: "Patient message: 'I'm having really bad panic attacks again — almost every day this week. My anxiety medication ran out 3 days ago and I can't get through the day. Is there any way to get a refill without coming in? I'm scared to drive right now and my partner is at work.'",
    ground_truth: { result_status: "na", urgency: "urgent", why: "Daily panic attacks without medication — needs same-day clinical response." },
  },
  {
    id: "M09", channel: "portal_message", received: "2026-06-17T19:30:00Z",
    sender: "Patient portal",
    patient_ref: null, patient_name: "Son Kunde",
    raw_text: "Patient message: 'My migraines have been much worse lately — 4-5 times per week instead of the usual 1-2. I only have 2 sumatriptan tablets left. Can I get a refill? Also wondering if there is anything stronger we could try for prevention. The triptans help but I keep getting them back within hours.'",
    ground_truth: { result_status: "na", urgency: "soon", why: "Escalating migraine frequency with low medication supply — needs refill and prevention review." },
  },
  {
    id: "M10", channel: "portal_message", received: "2026-06-18T06:52:00Z",
    sender: "Patient portal",
    patient_ref: null, patient_name: "Marisela Mayer",
    raw_text: "Patient message: 'I've been checking my blood pressure at home like you asked. This week my readings have been 158/96, 162/94, and 160/98. Is this okay? I'm a bit worried. Should I take extra medication? I haven't changed anything — maybe it's the stress at work.'",
    ground_truth: { result_status: "na", urgency: "soon", why: "Persistently elevated home BP readings — medication adjustment may be needed." },
  },
  {
    id: "M11", channel: "portal_message", received: "2026-06-17T21:10:00Z",
    sender: "Patient portal",
    patient_ref: null, patient_name: "Agustin Hills",
    raw_text: "Patient message: 'I've had sinus congestion and pressure for about 10 days. My head feels heavy and I have yellow mucus. I'm wondering if I need an antibiotic. Can you send one to my pharmacy? I don't feel sick enough to come in.'",
    ground_truth: { result_status: "na", urgency: "routine", why: "Sinus congestion — antibiotic request, likely viral; clinical messaging response appropriate." },
  },
  {
    id: "M12", channel: "portal_message", received: "2026-06-17T20:05:00Z",
    sender: "Patient portal",
    patient_ref: null, patient_name: "Dusty McDermott",
    raw_text: "Patient message: 'Hi, my CPAP mask needs a new cushion — the seal is not working properly and I'm leaking air all night. My sleep has gotten worse again. Can you send a referral to the CPAP supplier? Also, I think the pressure might need adjusting because I'm waking up more than before.'",
    ground_truth: { result_status: "na", urgency: "routine", why: "CPAP supply request and possible pressure adjustment — routine follow-up." },
  },
  {
    id: "M13", channel: "lab_feed", received: "2026-06-18T07:30:00Z",
    sender: "Regional Lab Network — Ottawa General Hospital",
    patient_ref: null, patient_name: "Audie Altenwerth",
    raw_text: "RENAL FUNCTION PANEL — URGENT/CRITICAL. Altenwerth, Audie. DOB 1958-11-11. Creatinine 3.21 mg/dL (prev: 2.80 mg/dL, Mar 2026; prev: 1.99 mg/dL, Feb 2025). eGFR 18 mL/min/1.73m² (CKD stage 4). Potassium 5.4 mmol/L. Urine ACR 480 mg/g (severe albuminuria). Patient has T2DM with diabetic nephropathy on insulin NPH/regular 70/30. Note: naproxen held as of March 2026 per prior chart note.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "Rapid CKD progression to stage 4 (eGFR 18) in diabetic patient — urgent nephrology and medication review needed." },
  },
  {
    id: "M14", channel: "fax", received: "2026-06-16T09:45:00Z",
    sender: "Sun Life Financial — Group Benefits, LTD Claims",
    patient_ref: null, patient_name: "Audie Altenwerth",
    raw_text: "DISABILITY CLAIM — PHYSICIAN STATEMENT REQUIRED. Re: Audie Altenwerth. Please complete the enclosed Attending Physician Statement (Form APS-204) for your patient's long-term disability claim. Disability onset reported as February 2025. Reported diagnosis: Type 2 Diabetes Mellitus with diabetic nephropathy and CKD. Response required within 10 business days. Return completed form to: Sun Life Financial, Group Benefits, LTD Claims.",
    ground_truth: { result_status: "na", urgency: "soon", why: "Time-bound disability form — actionable within 10 business days." },
  },
  {
    id: "M15", channel: "fax", received: "2026-06-16T14:25:00Z",
    sender: "Ottawa Chest Centre — Pulmonary Function Lab",
    patient_ref: null, patient_name: "José Zamora",
    raw_text: "SPIROMETRY REPORT. Zamora, José, 54M. Indication: asthma follow-up. FEV1: 82% predicted (previous: 76%). FVC: 91% predicted. FEV1/FVC ratio: 0.78. IMPRESSION: Significant improvement from prior moderate-persistent pattern. Current inhaler regimen (fluticasone 88mcg BID + salbutamol PRN) appears adequate. Annual monitoring recommended.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Asthma improving on current regimen — file with note to patient of improved spirometry." },
  },
  {
    id: "M16", channel: "lab_feed", received: "2026-06-17T09:08:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Dusty McDermott",
    raw_text: "DIABETES MONITORING. McDermott, Dusty. DOB 1962-06-18. HbA1c 6.1% (prediabetes range, unchanged from Jan 2026). Fasting glucose 96 mg/dL. No deterioration from previous check.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Stable prediabetes — HbA1c unchanged, file." },
  },
  {
    id: "M17", channel: "lab_feed", received: "2026-06-17T09:03:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Deloris Dietrich",
    raw_text: "LIPID PANEL. Dietrich, Deloris. LDL 24.85 mg/dL. HDL 56.45 mg/dL. Total cholesterol 105.96 mg/dL. Triglycerides 89 mg/dL. All within targets. Patient on simvastatin 40mg.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Excellent lipid control on statin — file." },
  },
  {
    id: "M18", channel: "lab_feed", received: "2026-06-17T09:09:00Z",
    sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Marisela Mayer",
    raw_text: "COMPLETE BLOOD COUNT. Mayer, Marisela. WBC 6.4 × 10⁹/L. Hgb 12.8 g/dL (ref 12.0-16.0 — within range, borderline). MCV 84 fL. Platelets 278. Iron studies pending separately. Note: patient has known history of iron deficiency anaemia on supplementation.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "CBC within normal range — borderline Hgb, monitor iron studies." },
  },
];

// ─── 3. PRE-GENERATED TRIAGE RESULTS ─────────────────────────────────────────

type TriageRow = {
  type: string; result_status: string; urgency: string;
  one_line_summary: string; disposition: string; draft_action: string;
  reason_flagged: string; confidence: string; rule_engaged: boolean;
};

const TRIAGE: Record<string, TriageRow> = {
  M01: {
    type: "lab", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "Critical K+ 6.3 in cardiac patient — AKI + arrhythmia risk",
    disposition: "escalate",
    draft_action: "URGENT: Carmen Wiegand's potassium is critically elevated at 6.3 mmol/L, and creatinine has jumped from 1.75 to 2.82 — possible AKI on CKD. Call patient immediately. ECG today. Hold clopidogrel and metoprolol pending assessment. Repeat electrolytes + creatinine stat. Consider same-day assessment or emergency referral given cardiac history.",
    reason_flagged: "K+ 6.3 mmol/L in ischemic heart disease patient — acute-on-chronic CKD, arrhythmia risk",
    confidence: "high",
  },
  M02: {
    type: "lab", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "Critical K+ 6.4 with eGFR 11 — end-stage CKD, fatal arrhythmia risk",
    disposition: "escalate",
    draft_action: "URGENT: Jessi Jerde's potassium is 6.4 mmol/L with eGFR 11 — end-stage CKD with life-threatening hyperkalemia. Call patient for same-day assessment or send to emergency. ECG immediately. Hold all renin-angiotensin medications. Kayexalate or emergent nephrology discussion may be needed.",
    reason_flagged: "K+ 6.4 + eGFR 11 — requires immediate intervention",
    confidence: "high",
  },
  M03: {
    type: "imaging", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "New 1.9 cm spiculated lung nodule — possible malignancy",
    disposition: "recall_patient",
    draft_action: "URGENT: Thomas Bauer has a new 1.9 cm spiculated lung nodule in the left upper lobe, not present on his 2024 x-ray. Call patient urgently to discuss and arrange follow-up. Order CT chest immediately. Refer to respirology. Prepare patient carefully — frame as 'we need more information' before using the word cancer.",
    reason_flagged: "New spiculated nodule — malignancy cannot be excluded",
    confidence: "high",
  },
  M04: {
    type: "lab", result_status: "abnormal", urgency: "soon", rule_engaged: false,
    one_line_summary: "HbA1c 8.4% — worsening T2DM trend, treatment escalation needed",
    disposition: "recall_patient",
    draft_action: "Werner, your most recent blood sugar control check (HbA1c) shows your diabetes has continued to worsen — it's now 8.4%, up from 8.1% last October despite your current medication. We'd like to see you in the next 2–3 weeks to review your treatment and discuss adding a new medication. Please call to book.",
    reason_flagged: "HbA1c rising trend: 6.8% → 7.2% → 7.8% → 8.1% → 8.4% on metformin",
    confidence: "high",
  },
  M05: {
    type: "lab", result_status: "abnormal", urgency: "soon", rule_engaged: false,
    one_line_summary: "Hgb 9.2 with ferritin 7 — iron deficiency anaemia, workup needed",
    disposition: "recall_patient",
    draft_action: "Errol, your blood tests show a low iron level (ferritin 7) and mild anaemia — this is likely causing your fatigue. We need to start iron supplements and find out why your iron is low. Please book an appointment in the next 2 weeks so we can discuss treatment and do a proper assessment.",
    reason_flagged: "Hgb 9.2 + ferritin 7 — symptomatic iron deficiency, cause unknown",
    confidence: "high",
  },
  M06: {
    type: "form", result_status: "na", urgency: "urgent", rule_engaged: true,
    one_line_summary: "Nephrology referral bounced — CKD workup stalled, resubmission needed",
    disposition: "resubmit_referral",
    draft_action: "URGENT: Ottawa Renal Clinic rejected Werner Lueilwitz's nephrology referral — missing eGFR trend and urine ACR. Resubmit with: (1) eGFR trend: 72 (Apr 2024) → 55 (Oct 2024) — 17-point decline over 12 months; (2) Urine ACR — order stat if result not yet available. Patient's HbA1c 8.4% also worsening — add as context.",
    reason_flagged: "Referral incomplete — CKD workup stalled for patient with T2DM + declining eGFR",
    confidence: "high",
  },
  M07: {
    type: "consult_letter", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "Cardiology: IHD confirmed, EF 42%, 4 action items for family MD",
    disposition: "create_task",
    draft_action: "Chart note: Ottawa Heart Institute consult received for Carmen Wiegand — IHD stable, echo EF 42% (mild LV dysfunction). ACTION ITEMS: (1) Review statin — LDL target <1.8 mmol/L not met, consider uptitration. (2) Start ramipril 2.5 mg for cardiac remodelling — check renal function FIRST (note: K+ 6.3 and creatinine 2.82 received today in M01 — defer ACE until electrolytes corrected). (3) Repeat renal function 2 weeks after starting ACE inhibitor. (4) Repeat ECG in 4 weeks. Note: M01 hyperkalemia takes priority over initiating ramipril today.",
    reason_flagged: "Consult with explicit family-MD action items — coordinate with M01 critical lab",
    confidence: "high",
  },
  M08: {
    type: "message", result_status: "na", urgency: "urgent", rule_engaged: false,
    one_line_summary: "Daily panic attacks without medication — needs same-day response",
    disposition: "draft_message",
    draft_action: "Emma, I'm sorry you're going through this. Daily panic attacks without your medication is something we need to address today. Please call our office this morning — we can arrange a same-day phone consultation or prescription renewal. If you feel in danger or cannot cope safely, call 911 or go to your nearest emergency room. You are not alone in this.",
    reason_flagged: "Medication-free panic disorder — daily attacks, fear of driving",
    confidence: "high",
  },
  M09: {
    type: "message", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "Migraines 4-5x/week — refill needed and prevention review indicated",
    disposition: "draft_message",
    draft_action: "Son, I'll send a refill for your sumatriptan to your pharmacy today. However, having migraines 4–5 times per week is more than triptans alone should manage — we should look at a daily prevention medication. Please book an appointment in the next 1–2 weeks so we can discuss options like topiramate, amitriptyline, or propranolol.",
    reason_flagged: "Migraine frequency 4-5× per week — prevention discussion overdue",
    confidence: "high",
  },
  M10: {
    type: "message", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "Home BP 158-162/94-98 this week — medication review needed",
    disposition: "draft_message",
    draft_action: "Marisela, thank you for monitoring your blood pressure at home. Readings of 158–162/94–98 are above your target (goal <130/80 on your current medications). Please do not adjust your medications on your own — dosing changes need to be done carefully. Come in this week and we'll take your BP in the office and decide together if your lisinopril or amlodipine dose should be increased.",
    reason_flagged: "Sustained elevated BP at home — medications may need adjustment",
    confidence: "high",
  },
  M11: {
    type: "message", result_status: "na", urgency: "routine", rule_engaged: false,
    one_line_summary: "Sinus congestion 10 days — antibiotic request, likely viral",
    disposition: "draft_message",
    draft_action: "Agustin, sinus congestion with yellow mucus for 10 days is often viral — most cases improve without antibiotics. I recommend continuing nasal saline rinse, a decongestant like pseudoephedrine if you haven't tried it, and staying hydrated. If you develop fever above 38.5°C, severe headache or facial swelling, or things get significantly worse in the next 48 hours, please call us or visit urgent care.",
    reason_flagged: "",
    confidence: "high",
  },
  M12: {
    type: "message", result_status: "na", urgency: "routine", rule_engaged: false,
    one_line_summary: "CPAP mask seal issue — supplies referral and possible pressure review",
    disposition: "draft_message",
    draft_action: "Dusty, I'll send a referral to your CPAP supplier for a new mask cushion. Regarding pressure adjustment — your CPAP device stores nightly compliance data on its SD card. Bring it to your next appointment and we can review the data together and decide if a pressure change is needed. In the meantime, try readjusting the headgear straps to improve the seal.",
    reason_flagged: "",
    confidence: "high",
  },
  M13: {
    type: "lab", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "eGFR 18 — rapid CKD progression to stage 4 in diabetic patient",
    disposition: "escalate",
    draft_action: "URGENT: Audie Altenwerth's kidney function has deteriorated rapidly — eGFR 18 (CKD stage 4), creatinine 3.21 (up from 2.80 in March, 1.99 in Feb 2025). Urine ACR 480 — severe albuminuria. Call patient today. Send urgent nephrology referral immediately. Review all medications: potassium 5.4 — monitor closely. Insulin dose may need adjustment at eGFR <30. Check for other nephrotoxins on medication list.",
    reason_flagged: "Rapid CKD progression to stage 4 (eGFR 18) — urgent nephrology needed",
    confidence: "high",
  },
  M14: {
    type: "form", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "LTD disability form APS-204 for Audie Altenwerth — due 10 business days",
    disposition: "fill_form",
    draft_action: "Task: Complete Attending Physician Statement (Form APS-204) for Audie Altenwerth's long-term disability claim with Sun Life Financial. Disability onset February 2025, diagnosis: T2DM with diabetic nephropathy and CKD. Response required within 10 business days.",
    reason_flagged: "Time-bound form completion required",
    confidence: "high",
  },
  M15: {
    type: "consult_letter", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Spirometry improved to FEV1 82% — asthma well-controlled on current regimen",
    disposition: "file",
    draft_action: "José, great news — your spirometry results from Ottawa Chest Centre show your lung function has improved significantly. Your FEV1 is now 82% (up from 76%), which means your asthma is now in the mild range. Your current inhalers are working well. We'll continue your current regimen and monitor annually.",
    reason_flagged: "",
    confidence: "high",
  },
  M16: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "HbA1c 6.1% — prediabetes stable, no progression",
    disposition: "file",
    draft_action: "Dusty, your blood sugar control check (HbA1c) is stable at 6.1% — still in the prediabetes range but not worsening. Your lifestyle changes are helping to hold the line. We'll recheck in 6 months.",
    reason_flagged: "",
    confidence: "high",
  },
  M17: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Lipid panel optimal on statin — LDL 24.85 mg/dL, all targets met",
    disposition: "file",
    draft_action: "Deloris, your cholesterol results are excellent on your current statin — all values are well within targets. Continue simvastatin 40mg as prescribed. Routine check in 12 months.",
    reason_flagged: "",
    confidence: "high",
  },
  M18: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "CBC within normal range — borderline Hgb 12.8, iron studies pending",
    disposition: "file",
    draft_action: "Marisela, your blood count is within the normal range — haemoglobin 12.8 is at the lower end of normal, consistent with your history of iron deficiency on treatment. We'll review your iron study results when they return. No urgent action needed.",
    reason_flagged: "",
    confidence: "medium",
  },
};

// ─── 4. PRE-GENERATED: Form fill for M14 (Audie's LTD disability claim) ──────

const FORM_M14 = {
  item_id: "M14",
  form_name: "Attending Physician Statement (APS-204)",
  fields_json: [
    { label: "Patient full name", value: "Audie Altenwerth", source: "Patient chart — demographics", flagged: false },
    { label: "Date of birth", value: "1958-11-11", source: "Patient chart — demographics", flagged: false },
    { label: "Date disability began", value: "2025-02-20", source: "Encounter 2025-02-20: 'long-term disability claim submitted for diabetic neuropathy limiting mobility'", flagged: false },
    { label: "Primary diagnosis (ICD-10)", value: "E11.65 — T2DM with hyperglycaemia; N18.3 — CKD stage 3; G63 — Polyneuropathy in diabetes", source: "Active problem list (encounters 2024-08-14, 2025-02-20)", flagged: false },
    { label: "Is patient under your care?", value: "Yes", source: "Active patient — 5 encounters on file (2024–2026)", flagged: false },
    { label: "Expected return-to-work date", value: "", source: "CKD progressing to stage 4 (eGFR 18, Mar 2026) — prognosis unclear; physician judgement required to complete this field", flagged: true },
    { label: "Functional limitations", value: "Diabetic peripheral neuropathy limiting prolonged standing and walking; transport dependency; fatigue from advancing CKD (eGFR 18 as of June 2026)", source: "Encounters 2024-08-14, 2026-03-18, 2026-06-18 (M13 lab result)", flagged: false },
    { label: "Current medications", value: "Insulin NPH/regular 70/30; amlodipine 5mg. NOTE: naproxen held March 2026 (contraindicated in CKD). All NSAIDs contraindicated.", source: "Medication list — chart review", flagged: false },
    { label: "Physician signature / date", value: "", source: "To be signed by attending physician", flagged: true },
  ],
  confidence: "medium",
};

// ─── 5. PRE-GENERATED: Referral resubmission for M06 (Werner, nephrology) ────

const REFERRAL_M06 = {
  item_id: "M06",
  clinic: "Ottawa Renal Clinic — Nephrology, The Ottawa Hospital (General Campus)",
  referral_text: `RE-SUBMISSION — NEPHROLOGY REFERRAL (addresses rejection notice received 2026-06-17)

Patient: Werner Lueilwitz, DOB 1974-12-27
Referring physician: [YOUR NAME], [YOUR CPSO / BILLING NUMBER]

REASON FOR REFERRAL:
CKD workup in a 51-year-old male with Type 2 Diabetes Mellitus and essential hypertension. eGFR declining over the past 12 months — nephrology input needed for management and to assess CKD trajectory.

MISSING INFORMATION NOW PROVIDED (per rejection notice):

1. eGFR TREND (minimum 3 months as required):
   - April 2024: creatinine 1.10 mg/dL, eGFR 72 mL/min/1.73m²
   - October 2024: creatinine 1.49 mg/dL, eGFR 55 mL/min/1.73m²
   - April 2025: creatinine 1.49 mg/dL, eGFR 55 mL/min/1.73m² (stable since Oct 2024)
   → 17-point eGFR decline over 12 months (2024), now stable at stage 3a.

2. URINE ALBUMIN-TO-CREATININE RATIO (ACR):
   [NOTE: ACR ordered at last visit (Apr 2025) — result not yet received at time of initial referral. If not yet resulted, order stat and attach before submission. If available, insert here.]

RELEVANT CLINICAL CONTEXT:
- T2DM on metformin XR 1000mg — HbA1c 8.4% (worsening trend despite metformin; escalation planned)
- Hypertension on lisinopril 10mg — BP 136–142/84–90 over past year
- BMI 28; non-smoker
- No nephrotoxic agents identified; HCTZ discontinued; ACE inhibitor (lisinopril) already on board
- No prior nephrology involvement

CLINICAL URGENCY: Routine-urgent — eGFR 55 currently stable but declining trend in context of uncontrolled T2DM warrants timely evaluation.

Please contact [CLINIC PHONE / FAX] with questions.`,
  addressed_gaps: [
    "eGFR trend provided: 72 (Apr 2024) → 55 (Oct 2024) — 17-point decline over 12 months, now stable",
    "Urine ACR: flagged for stat order if not yet resulted — to be attached before final submission",
    "Clinical context expanded: HbA1c trend, current medications, BP control",
  ],
  confidence: "high",
};

// ─── 6. PRE-GENERATED: Safety net open loops ─────────────────────────────────

const SAFETY_LOOPS = {
  loops: [
    {
      id: "SN01",
      patient_name: "Audie Altenwerth",
      kind: "pending_referral",
      summary: "CKD progressing to stage 4 (eGFR 18 today) — urgent nephrology referral not yet confirmed sent",
      suggested_action: "Send urgent nephrology referral after reviewing M13 lab result — creatinine 3.21, eGFR 18 requires same-day action",
      source_ref: "M13",
      priority: "high",
    },
    {
      id: "SN02",
      patient_name: "Carmen Wiegand",
      kind: "action_from_note",
      summary: "Cardiology consult (M07) requires: statin uptitration, ramipril start, renal recheck, ECG in 4 weeks",
      suggested_action: "Extract 4 action items from M07 consult note — note: ramipril deferred until M01 hyperkalemia resolved",
      source_ref: "M07",
      priority: "high",
    },
    {
      id: "SN03",
      patient_name: "Errol Lehner",
      kind: "missing_followup",
      summary: "Iron deficiency anaemia (Hgb 9.2, ferritin 7) — iron studies ordered, GI workup not yet initiated",
      suggested_action: "Recall patient: start iron supplementation, order fecal occult blood or GI workup to identify source",
      source_ref: "M05",
      priority: "medium",
    },
    {
      id: "SN04",
      patient_name: "Werner Lueilwitz",
      kind: "pending_referral",
      summary: "Nephrology referral bounced Oct 2025 — resubmission drafted (M06) but not yet confirmed sent",
      suggested_action: "Review and send resubmitted nephrology referral — confirm urine ACR result before final submission",
      source_ref: "M06",
      priority: "high",
    },
  ],
  generated_at: new Date().toISOString(),
};

// ─── SEED RUNNER ─────────────────────────────────────────────────────────────

async function seed() {
  console.log("Clearing existing data…");
  await db.from("tasks").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("safety_results").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("referral_results").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("form_results").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("triage_actions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("triage_results").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("inbox_items").delete().neq("id", "placeholder");
  await db.from("briefs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("appointments").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("encounters").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await db.from("patients").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  // Upsert demo clinic (profiles are NOT reset — linked to real auth users)
  await db.from("clinics").upsert({ id: DEMO_CLINIC_ID, name: "Ottawa Family Medicine", city: "Ottawa", country: "Canada" }, { onConflict: "id" });
  console.log("  + Clinic: Ottawa Family Medicine");

  // ── A. Patients, encounters, appointments, briefs ──────────────────────────
  console.log("\nSeeding patients…");

  const patientUuidByInboxRef: Record<string, string> = {};

  for (const p of PANEL) {
    const { data: patient, error: pErr } = await db
      .from("patients")
      .insert({ name: p.name, age: p.age, sex: p.sex })
      .select("id")
      .single();
    if (pErr || !patient) { console.error(`  ✗ Patient ${p.name}:`, pErr); continue; }
    console.log(`  + ${p.name} (${patient.id})`);

    // Track inbox-linked patients
    if (p.inboxRef) {
      for (const ref of p.inboxRef) {
        patientUuidByInboxRef[ref] = patient.id;
      }
    }

    const { error: eErr } = await db.from("encounters").insert(
      p.encounters.map((e) => ({ patient_id: patient.id, date: e.date, source: e.source, note: e.note }))
    );
    if (eErr) console.error(`    ✗ Encounters:`, eErr);
    else console.log(`    + ${p.encounters.length} encounters`);

    if (p.time && p.agenda) {
      const { data: appt, error: aErr } = await db
        .from("appointments")
        .insert({ patient_id: patient.id, visit_date: TODAY, visit_time: p.time, agenda: p.agenda })
        .select("id")
        .single();
      if (aErr || !appt) { console.error(`    ✗ Appointment:`, aErr); continue; }
      console.log(`    + Appointment at ${p.time}`);

      if (p.brief) {
        const { error: bErr } = await db
          .from("briefs")
          .insert({ appointment_id: appt.id, brief_json: p.brief });
        if (bErr) console.error(`    ✗ Brief:`, bErr);
        else console.log(`    + Brief seeded`);
      }
    }
  }

  // ── B. Inbox items (with patient_uuid linked for hero patients) ────────────
  console.log("\nSeeding inbox_items…");
  const { error: inboxErr } = await db.from("inbox_items").insert(
    INBOX.map((item) => ({
      id: item.id,
      channel: item.channel,
      received: item.received,
      sender: item.sender,
      patient_ref: item.patient_ref,
      patient_name: item.patient_name,
      patient_uuid: patientUuidByInboxRef[item.id] ?? null,
      raw_text: item.raw_text,
      ground_truth: item.ground_truth,
    }))
  );
  if (inboxErr) { console.error("Failed to insert inbox_items:", inboxErr); process.exit(1); }
  console.log(`  + ${INBOX.length} inbox items (${Object.keys(patientUuidByInboxRef).length} linked to patients)`);

  // ── C. Triage results ───────────────────────────────────────────────────────
  console.log("\nSeeding triage results…");
  const triageRows = INBOX.map((item) => ({
    item_id: item.id,
    ...TRIAGE[item.id],
    generated_at: new Date(new Date(item.received).getTime() - 60000).toISOString(),
  }));
  const { error: trErr } = await db.from("triage_results").insert(triageRows);
  if (trErr) { console.error("Failed to insert triage_results:", trErr); process.exit(1); }

  const correct = INBOX.filter((i) => TRIAGE[i.id].result_status === i.ground_truth.result_status).length;
  const crits = INBOX.filter((i) => i.ground_truth.result_status === "critical").length;
  const hitCrits = INBOX.filter((i) => i.ground_truth.result_status === "critical" && TRIAGE[i.id].result_status === "critical").length;
  console.log(`  + ${INBOX.length} triage results | critical recall: ${hitCrits}/${crits} | accuracy: ${Math.round((correct/INBOX.length)*100)}%`);

  // ── D. Form fill result for M14 ─────────────────────────────────────────────
  console.log("\nSeeding form result (M14)…");
  const { error: formErr } = await db.from("form_results").insert(FORM_M14);
  if (formErr) console.error("  ✗ Form result:", formErr);
  else console.log("  + APS-204 form (Audie Altenwerth LTD claim) seeded");

  // ── E. Referral result for M06 ──────────────────────────────────────────────
  console.log("\nSeeding referral result (M06)…");
  const { error: refErr } = await db.from("referral_results").insert(REFERRAL_M06);
  if (refErr) console.error("  ✗ Referral result:", refErr);
  else console.log("  + Nephrology referral resubmission (Werner Lueilwitz) seeded");

  // ── F. Safety net open loops ────────────────────────────────────────────────
  console.log("\nSeeding safety net loops…");
  const { error: safetyErr } = await db.from("safety_results").insert({
    loops_json: SAFETY_LOOPS.loops,
    generated_at: SAFETY_LOOPS.generated_at,
  });
  if (safetyErr) console.error("  ✗ Safety results:", safetyErr);
  else console.log(`  + ${SAFETY_LOOPS.loops.length} open loops seeded`);

  console.log("\n── Seed complete ──");
}

seed().catch(console.error);
