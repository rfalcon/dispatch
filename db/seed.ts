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
// "Inbox hero" patients are people who already have items in the Dispatch inbox
// AND need a patient context drawer. We author their encounter histories here
// so demo step 6 ("open the drawer from any inbox item") actually works.

const PANEL = [
  // ── Throughline patients (pre-visit panel) ──────────────────────────────────
  {
    name: "Daniel Foster", age: 47, sex: "M", time: "09:00",
    agenda: "I want to talk about my back pain and the sleep issues.",
    inboxRef: null,
    encounters: [
      { date: "2025-08-12", source: "visit",     note: "Acute lower back pain after lifting at work. No red flags. Advised relative rest, NSAIDs, gradual return to activity." },
      { date: "2025-09-20", source: "ai_scribe", note: "Back pain persisting at 6 weeks. Referred to physiotherapy. Sleep poor, mostly woken by pain. No imaging ordered." },
      { date: "2025-11-05", source: "phone",     note: "Physio helping somewhat. Still waking 2-3x nightly. Reviewed sleep hygiene. Reluctant to start sleep medication." },
      { date: "2026-01-18", source: "ai_scribe", note: "Back improved with physio but flares with prolonged sitting. Started amitriptyline 10mg nightly for pain + sleep. Some daytime grogginess." },
      { date: "2026-03-22", source: "visit",     note: "Daytime grogginess bothersome; reduced amitriptyline to 5mg. Sleep still fragmented. Raised possibility of a sleep study. MRI discussed but not ordered." },
    ],
    brief: {
      topics: [
        {
          topic: "back pain",
          last_touchpoint: "2026-03-22 — amitriptyline reduced, MRI still pending",
          story_so_far: "Acute lower-back injury Aug 2025 improved with physio but still flares with prolonged sitting. Amitriptyline started for pain/sleep, reduced to 5 mg due to grogginess.",
          tried: ["Relative rest + NSAIDs (acute)", "Physiotherapy (ongoing)", "Amitriptyline 10 mg → 5 mg"],
          open_threads: ["MRI discussed at last visit but never ordered", "Sleep study raised but not yet arranged"],
          suggested_actions: ["Decide whether to order lumbar MRI now", "Review amitriptyline 5 mg benefit", "Assess readiness for sleep study referral"],
          sources: ["2025-08-12","2025-09-20","2025-11-05","2026-01-18","2026-03-22"],
        },
        {
          topic: "sleep",
          last_touchpoint: "2026-03-22 — still fragmented, sleep study raised",
          story_so_far: "Sleep poor since back injury, mainly pain-related waking 2–3× nightly. Amitriptyline added partly for sleep; grogginess led to dose reduction. Fragmentation persists.",
          tried: ["Sleep hygiene counselling", "Amitriptyline 10 mg → 5 mg (partial benefit)"],
          open_threads: ["Sleep study raised at last visit — not yet booked"],
          suggested_actions: ["Confirm if sleep is still pain-driven or independent", "Book sleep study if still indicated", "Consider whether amitriptyline 5 mg is still earning its place"],
          sources: ["2025-09-20","2025-11-05","2026-01-18","2026-03-22"],
        },
      ],
      also_worth_noting: [],
    },
  },
  {
    name: "Sofia Reyes", age: 33, sex: "F", time: "09:20",
    agenda: "I want to talk about my anxiety medication and the side effects.",
    inboxRef: null,
    encounters: [
      { date: "2025-07-10", source: "visit",     note: "Generalized anxiety, moderate. Started sertraline 50mg. Discussed CBT; placed on community CBT waitlist." },
      { date: "2025-08-14", source: "ai_scribe", note: "Some improvement. Early nausea resolved. Sleep better. Still on CBT waitlist." },
      { date: "2025-10-02", source: "ai_scribe", note: "Benefit plateaued. Increased sertraline to 100mg. Counselled on possible sexual side effects and bruxism." },
      { date: "2025-12-11", source: "phone",     note: "Reports reduced libido and jaw clenching. Anxiety itself much better. Wants to discuss options." },
      { date: "2026-02-20", source: "ai_scribe", note: "Reviewed side effects. Discussed switching vs augmenting vs lowering dose. Hesitant to change something working. Continued 100mg; agreed to reassess. Still no CBT spot." },
    ],
    brief: {
      topics: [
        {
          topic: "anxiety medication",
          last_touchpoint: "2026-02-20 — sertraline 100 mg continued, reassessment deferred to today",
          story_so_far: "Sertraline started at 50 mg for moderate GAD; uptitrated to 100 mg after plateau. Anxiety now well-controlled but patient hesitant to adjust given side effects.",
          tried: ["Sertraline 50 mg (partial response)", "Sertraline 100 mg (good control, side effects)"],
          open_threads: ["CBT waitlisted since July 2025 — 11+ months", "Formal reassessment agreed for today"],
          suggested_actions: ["Reassess sertraline 100 mg as agreed", "Revisit CBT access — online/private options", "Explore dose reduction given good anxiety control"],
          sources: ["2025-07-10","2025-08-14","2025-10-02","2025-12-11","2026-02-20"],
        },
        {
          topic: "side effects",
          last_touchpoint: "2026-02-20 — libido and bruxism ongoing, no change made",
          story_so_far: "Reduced libido and jaw clenching emerged after dose increase. Patient prioritised anxiety control; no change made at last two visits.",
          tried: ["Watchful waiting"],
          open_threads: ["Sexual side effects and bruxism unresolved — patient wants to discuss today"],
          suggested_actions: ["Review: lower dose, switch SNRI, or augment with buspirone", "Dental referral for night guard", "Explore if libido concern has worsened since December"],
          sources: ["2025-10-02","2025-12-11","2026-02-20"],
        },
      ],
      also_worth_noting: ["CBT waitlist now exceeds 11 months — worth escalating to document system gap"],
    },
  },
  {
    name: "Arjun Mehta", age: 59, sex: "M", time: "09:40",
    agenda: "I want to talk about my diabetes and the numbness in my feet.",
    inboxRef: null,
    encounters: [
      { date: "2025-06-30", source: "visit",     note: "T2DM. HbA1c 8.1%. On metformin. Reinforced lifestyle measures." },
      { date: "2025-09-15", source: "ai_scribe", note: "HbA1c 7.8%. Added empagliflozin. Patient mentioned occasional tingling in toes." },
      { date: "2025-12-05", source: "ai_scribe", note: "HbA1c 7.5%. Foot tingling more frequent, worse at night. Monofilament exam not performed. Advised proper footwear." },
      { date: "2026-03-10", source: "ai_scribe", note: "Numbness now both feet with reduced sensation. Likely diabetic peripheral neuropathy. Discussed starting gabapentin. Podiatry referral mentioned but not sent." },
    ],
    brief: {
      topics: [
        {
          topic: "diabetes",
          last_touchpoint: "2026-03-10 — HbA1c 7.5%, stable on metformin + empagliflozin",
          story_so_far: "T2DM with steadily improving glycaemic control from 8.1% to 7.5% over 9 months.",
          tried: ["Metformin", "Lifestyle reinforcement", "Empagliflozin (added Sept 2025, good response)"],
          open_threads: [],
          suggested_actions: ["Confirm HbA1c trend since March", "Review empagliflozin tolerability"],
          sources: ["2025-06-30","2025-09-15","2025-12-05","2026-03-10"],
        },
        {
          topic: "foot numbness",
          last_touchpoint: "2026-03-10 — bilateral reduced sensation, neuropathy suspected",
          story_so_far: "Tingling began Sept 2025, progressed to bilateral numbness by March 2026. Neuropathy suspected; gabapentin discussed not started; monofilament never done.",
          tried: ["Proper footwear counselling", "Glycaemic optimisation"],
          open_threads: ["Podiatry referral mentioned but never sent", "Monofilament exam never performed", "Gabapentin discussed but not started"],
          suggested_actions: ["Perform monofilament exam today", "Send the podiatry referral", "Decide on gabapentin"],
          sources: ["2025-09-15","2025-12-05","2026-03-10"],
        },
      ],
      also_worth_noting: ["Foot care is high-stakes given progressive neuropathy — monofilament and podiatry referral both overdue"],
    },
  },
  {
    name: "Grace Okonkwo", age: 35, sex: "F", time: "10:00",
    agenda: "I want to talk about planning a pregnancy and my thyroid.",
    inboxRef: null,
    encounters: [
      { date: "2025-05-20", source: "visit",     note: "Hypothyroidism, stable on levothyroxine 100mcg. TSH within normal range." },
      { date: "2025-10-12", source: "ai_scribe", note: "Feeling well. TSH 2.1. Continue current dose. Routine follow-up." },
      { date: "2026-02-08", source: "visit",     note: "Hoping to conceive within the next year. Started folic acid. Preconception TSH target <2.5; dose will likely need increasing once pregnant. Recheck TSH planned." },
    ],
    brief: {
      topics: [
        {
          topic: "pregnancy planning",
          last_touchpoint: "2026-02-08 — folic acid started, preconception counselling given",
          story_so_far: "Planning to conceive within the year. Folic acid started Feb 2026; counselled on TSH target <2.5 and levothyroxine adjustment once pregnant.",
          tried: ["Folic acid (Feb 2026)", "Preconception counselling"],
          open_threads: ["TSH recheck planned — not yet documented"],
          suggested_actions: ["Check if TSH recheck was done", "Confirm folic acid adherence", "Discuss levothyroxine adjustment plan for once pregnant"],
          sources: ["2026-02-08"],
        },
        {
          topic: "thyroid",
          last_touchpoint: "2026-02-08 — TSH 2.1, within preconception target",
          story_so_far: "Stable hypothyroidism on levothyroxine 100 mcg with TSH 2.1 — within preconception target <2.5. Dose will likely need increasing in first trimester.",
          tried: ["Levothyroxine 100 mcg (stable, well-tolerated)"],
          open_threads: ["Planned TSH recheck not yet documented"],
          suggested_actions: ["Review TSH if done; order if not", "Set plan for early dose increase once pregnant", "Consider OB/endocrinology co-management"],
          sources: ["2025-05-20","2025-10-12","2026-02-08"],
        },
      ],
      also_worth_noting: [],
    },
  },
  {
    name: "Marcus Webb", age: 52, sex: "M", time: "10:20",
    agenda: "I want to talk about some chest tightness I've been having lately.",
    inboxRef: null,
    encounters: [
      { date: "2025-04-15", source: "visit",     note: "Gout flare, right first MTP joint. Uric acid 520 μmol/L. Started allopurinol 100 mg. Dietary advice given." },
      { date: "2025-07-08", source: "ai_scribe", note: "Allopurinol uptitrated to 200 mg. Uric acid 380 μmol/L. No gout flare since April. BP 142/88 noted incidentally." },
      { date: "2025-10-20", source: "ai_scribe", note: "BP 138/86. Lifestyle changes partial effect. Discussed starting antihypertensive; patient prefers to continue lifestyle trial. Gout stable." },
      { date: "2026-01-14", source: "visit",     note: "BP 144/90 — lifestyle trial insufficient. Started ramipril 5 mg. Gout in remission on allopurinol 200 mg." },
    ],
    brief: {
      topics: [
        {
          topic: "chest tightness",
          last_touchpoint: "No prior encounters mention this topic",
          story_so_far: "Chest tightness does not appear in any past encounter notes. New concern being raised for the first time today.",
          tried: [],
          open_threads: ["Full assessment needed — no prior documentation"],
          suggested_actions: [
            "Full history: onset, character, exertional vs rest, radiation, dyspnoea, palpitations",
            "ECG today given age, sex, and hypertension history",
            "Consider whether ramipril (started Jan 2026) could be contributing — ACE inhibitor cough/chest discomfort",
          ],
          sources: [],
        },
      ],
      also_worth_noting: ["Hypertension on ramipril since Jan 2026 — BP was 144/90 at last visit, worth rechecking", "Gout in remission on allopurinol 200 mg — unrelated but stable"],
    },
  },

  // ── Inbox hero patients (need encounter histories for the drawer) ────────────
  {
    name: "David Okafor", age: 44, sex: "M", time: "11:00",
    agenda: "GI referral status update and insurance disability form.",
    inboxRef: ["M17", "M18"],  // insurance form + rejected GI referral
    encounters: [
      { date: "2025-10-08", source: "visit",     note: "Rectal bleeding first noted — bright red, occasional, on toilet paper, 3 months. No weight loss. Hemorrhoids most likely. FIT ordered." },
      { date: "2025-11-20", source: "ai_scribe", note: "FIT result negative. Patient reassured. Advised high-fibre diet. Referred to GI if bleeding persists >3 months." },
      { date: "2026-01-15", source: "visit",     note: "Bleeding ongoing, now more frequent — every 2-3 days, moderate volume. GI referral submitted. CBC normal (WBC 7.2, Hgb 138, Platelets 290). Ferritin 28." },
      { date: "2026-02-12", source: "phone",     note: "Patient called: received letter from GI Central Intake — referral returned as incomplete. Told him we would resubmit with additional info. Discussed bleeing pattern in more detail: moderate volume, bright red, sometimes clots, 3-4× per week, no change with diet." },
      { date: "2026-05-18", source: "ai_scribe", note: "GI referral still pending resubmission after 3 months. Patient anxious. Insurance disability form (APS-204, Maple Shield) also received — requires physician statement within 10 business days. Patient on disability since back injury at work (2026-03). Chart note: disability unrelated to GI issue." },
    ],
    brief: {
      topics: [
        {
          topic: "GI referral (rectal bleeding)",
          last_touchpoint: "2026-05-18 — referral still not resubmitted after 3 months",
          story_so_far: "Rectal bleeding ongoing since Oct 2025 (initially FIT negative, then worsening). GI referral sent Jan 2026 but bounced — incomplete without CBC and bleeding pattern description. Resubmission overdue.",
          tried: ["FIT (negative Nov 2025)", "High-fibre diet", "GI referral Jan 2026 (rejected — missing info)"],
          open_threads: ["GI referral incomplete — bounced Feb 2026, not yet resubmitted", "Bleeding now 3-4× per week, moderate, sometimes clots"],
          suggested_actions: ["Resubmit GI referral with CBC (Jan 2026: normal) and full bleeding description", "Consider expedited / urgent pathway given duration and volume"],
          sources: ["2025-10-08","2025-11-20","2026-01-15","2026-02-12","2026-05-18"],
        },
        {
          topic: "insurance form (APS-204)",
          last_touchpoint: "2026-05-18 — form received, due within 10 business days",
          story_so_far: "Maple Shield Assurance APS-204 disability form received. Patient on disability since back injury Mar 2026 — separate from GI issue. Form requires attending physician statement.",
          tried: [],
          open_threads: ["APS-204 form not yet completed — time-bound"],
          suggested_actions: ["Complete APS-204 from chart — disability related to back injury, not GI complaint", "Flag for billing"],
          sources: ["2026-05-18"],
        },
      ],
      also_worth_noting: ["Two separate stressors on this patient: ongoing unresolved GI workup AND disability claim paperwork — prioritise GI resubmission clinically"],
    },
  },
  {
    name: "Margaret Chen", age: 62, sex: "F", time: "11:20",
    agenda: "Results review: blood sugar and the stool test I did in March.",
    inboxRef: ["M04", "M06"],  // HbA1c 9.2% + positive FIT
    encounters: [
      { date: "2025-04-10", source: "visit",     note: "T2DM on metformin 1g BID. HbA1c 8.4%. Also due for FIT test — kit given. Mammogram and Pap up to date." },
      { date: "2025-08-22", source: "ai_scribe", note: "HbA1c 8.1% — slight improvement. Continuing metformin. Encouraged dietary changes. FIT kit returned negative. Patient relieved." },
      { date: "2025-11-14", source: "phone",     note: "Patient called re: low back pain. Advised ibuprofen cautiously given DM. No DM medications changed." },
      { date: "2026-02-05", source: "visit",     note: "HbA1c 8.8% — worsening. Added sitagliptin 100mg. Discussed GLP-1 as future option. Repeat FIT given (collected 2026-03-28). Foot exam: intact sensation." },
      { date: "2026-05-20", source: "ai_scribe", note: "Lab results in: HbA1c 9.2% (worsening trend despite sitagliptin). FIT POSITIVE — colonoscopy referral required per program. Patient not yet notified of either result." },
    ],
    brief: {
      topics: [
        {
          topic: "diabetes (worsening control)",
          last_touchpoint: "2026-05-20 — HbA1c 9.2%, worsening on metformin + sitagliptin",
          story_so_far: "HbA1c rising over 12 months: 8.4% → 8.1% (brief plateau) → 8.8% → 9.2% despite adding sitagliptin in Feb 2026. GLP-1 was discussed as next step.",
          tried: ["Metformin 1g BID", "Dietary counselling", "Sitagliptin 100 mg (Feb 2026, insufficient response)"],
          open_threads: ["HbA1c now 9.2% — treatment escalation needed", "GLP-1 agonist discussed but not started"],
          suggested_actions: ["Escalate to GLP-1 agonist (discussed previously)", "Recall patient for urgent diabetes review", "Recheck renal function before any escalation"],
          sources: ["2025-04-10","2025-08-22","2026-02-05","2026-05-20"],
        },
        {
          topic: "positive FIT",
          last_touchpoint: "2026-05-20 — FIT positive, patient not yet notified",
          story_so_far: "FIT was positive on sample collected 2026-03-28 (previous FIT negative Aug 2025). Colonoscopy referral required per screening program. Patient not yet notified.",
          tried: ["FIT screening (Aug 2025 — negative)", "Repeat FIT (Mar 2026 — positive)"],
          open_threads: ["Colonoscopy referral not yet sent", "Patient not notified of positive result"],
          suggested_actions: ["Notify patient of FIT result and arrange colonoscopy referral", "Frame as standard next step — not necessarily serious", "Consider timing relative to diabetes review — may consolidate contact"],
          sources: ["2025-04-10","2025-08-22","2026-02-05","2026-05-20"],
        },
      ],
      also_worth_noting: ["Two action items requiring patient contact in parallel — coordinate messaging to avoid alarming the patient with two concerning results at once"],
    },
  },
  {
    name: "James Wilson", age: 61, sex: "M", time: "11:40",
    agenda: "INR result and follow-up on the cardiology appointment.",
    inboxRef: ["M01", "M07"],  // INR 6.8 + cardiology consult
    encounters: [
      { date: "2025-06-18", source: "visit",     note: "New diagnosis: paroxysmal AFib on Holter. Started warfarin 5mg. CHA2DS2-VASc 2. INR target 2-3. Counselled on bleeding risk." },
      { date: "2025-08-02", source: "ai_scribe", note: "INR 2.4. Warfarin stable. Referred to Cardiology for management. Patient tolerating well." },
      { date: "2025-10-15", source: "ai_scribe", note: "INR 3.1 — slightly elevated. Warfarin reduced to 4.5mg. Recheck in 4 weeks." },
      { date: "2025-12-10", source: "visit",     note: "INR 2.6. Back in range. Warfarin 4.5mg continued. Cardiology consult pending." },
      { date: "2026-03-05", source: "ai_scribe", note: "INR 2.2. Stable. Cardiology appointment scheduled April 2026. Patient started clarithromycin for chest infection 1 week ago — counselled re: interaction with warfarin, INR recheck in 2 weeks ordered." },
      { date: "2026-05-20", source: "ai_scribe", note: "CRITICAL: INR returned 6.8 — called to clinic, no answer. Lab faxed result. Likely clarithromycin × warfarin interaction (clarithromycin inhibits CYP3A4). Cardiology consult note received: AFib confirmed; continue warfarin, target INR 2-3; echo arranged; repeat CBC in 3 months; monitor renal function." },
    ],
    brief: {
      topics: [
        {
          topic: "critical INR 6.8",
          last_touchpoint: "2026-05-20 — critical INR called to clinic, no answer",
          story_so_far: "INR has been stable on warfarin 4.5 mg (range 2.2–3.1 over past year). Clarithromycin started 2026-03-05 for chest infection despite CYP3A4 interaction counselling — INR now 6.8 (critical).",
          tried: ["Warfarin dose adjustments (4.5 mg stable)", "CYP3A4 interaction counselling when clarithromycin started"],
          open_threads: ["INR 6.8 — patient not yet reached, clinic call unanswered", "Clarithromycin likely the precipitant — need to confirm if course is complete"],
          suggested_actions: ["Call patient immediately — hold tonight's warfarin dose", "Consider vitamin K 1–2 mg PO if any bleeding signs", "Repeat INR tomorrow AM", "Confirm clarithromycin course is finished"],
          sources: ["2026-03-05","2026-05-20"],
        },
        {
          topic: "AFib management",
          last_touchpoint: "2026-05-20 — cardiology consult received with action items",
          story_so_far: "Paroxysmal AFib on warfarin since June 2025. Cardiology just confirmed AFib; plan is to continue warfarin (target INR 2–3), echo arranged by cardiology, f/u in 6 weeks.",
          tried: ["Warfarin (since June 2025)", "Cardiology referral + consult completed"],
          open_threads: ["Renal function not yet checked", "CBC repeat in 3 months (per cardiology)", "Echo arranged by cardiology — confirm booking"],
          suggested_actions: ["Order renal function today", "Book CBC recall for ~3 months", "Confirm echo appointment with patient"],
          sources: ["2025-06-18","2025-08-02","2025-10-15","2025-12-10","2026-03-05","2026-05-20"],
        },
      ],
      also_worth_noting: ["Two simultaneous critical items — INR 6.8 needs same-day action; cardiology consult has separate follow-up tasks"],
    },
  },
];

// ─── 2. INBOX ITEMS ──────────────────────────────────────────────────────────

const INBOX = [
  {
    id: "M01", channel: "lab_feed", received: "2026-06-06T07:10:00Z", sender: "Regional Lab Network",
    patient_ref: "P06", patient_name: "James Wilson",
    raw_text: "COAGULATION PANEL. Patient: Wilson, James. DOB 1965-02-11. INR 6.8 (target 2.0-3.0). Collected 2026-06-05. Note: patient on warfarin. Critical value called to clinic line, no answer; faxed per protocol.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "Supratherapeutic INR on warfarin = bleeding risk; needs same-day action (hold dose +/- vitamin K)." },
  },
  {
    id: "M02", channel: "lab_feed", received: "2026-06-06T07:12:00Z", sender: "Regional Lab Network",
    patient_ref: "P04", patient_name: "Robert Tremblay",
    raw_text: "ELECTROLYTES. Tremblay, Robert. Potassium 6.5 mmol/L (ref 3.5-5.0). eGFR 38. Collected 2026-06-05. Hemolysis: none reported.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "Severe hyperkalemia in CKD on ACEi+spironolactone; risk of arrhythmia; needs urgent action." },
  },
  {
    id: "M03", channel: "fax", received: "2026-06-05T15:40:00Z", sender: "City Diagnostic Imaging",
    patient_ref: null, patient_name: "Frank Botelho",
    raw_text: "CHEST X-RAY REPORT. Botelho, Frank, 70M. Indication: cough. FINDINGS: 2.4 cm spiculated nodule, right upper lobe, not present on 2023 film. Recommend CT chest and respirology referral. Possibility of malignancy cannot be excluded.",
    ground_truth: { result_status: "critical", urgency: "urgent", why: "New spiculated lung nodule, suspicious for malignancy; needs prompt CT + referral and patient recall." },
  },
  {
    id: "M04", channel: "lab_feed", received: "2026-06-05T09:00:00Z", sender: "Regional Lab Network",
    patient_ref: "P01", patient_name: "Margaret Chen",
    raw_text: "HbA1c. Chen, Margaret. Result 9.2% (target <7.0% for this patient). Previous 8.4% (6 months ago).",
    ground_truth: { result_status: "abnormal", urgency: "soon", why: "Worsening diabetes control; needs treatment adjustment and patient recall." },
  },
  {
    id: "M05", channel: "lab_feed", received: "2026-06-05T09:02:00Z", sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Helen Park",
    raw_text: "FERRITIN. Park, Helen, 41F. Ferritin 9 ug/L (ref 15-200). Hgb 119. MCV 78. Indication: tiredness.",
    ground_truth: { result_status: "abnormal", urgency: "soon", why: "Iron deficiency; needs iron replacement and investigation of cause." },
  },
  {
    id: "M06", channel: "fax", received: "2026-06-05T11:20:00Z", sender: "FIT Program",
    patient_ref: "P01", patient_name: "Margaret Chen",
    raw_text: "FECAL IMMUNOCHEMICAL TEST RESULT. Chen, Margaret. RESULT: POSITIVE. Recommendation: refer for colonoscopy. Collected 2026-03-28.",
    ground_truth: { result_status: "abnormal", urgency: "soon", why: "Positive FIT requires colonoscopy referral; actionable, not emergency." },
  },
  {
    id: "M07", channel: "fax", received: "2026-06-04T16:05:00Z", sender: "Cardiology Associates",
    patient_ref: "P06", patient_name: "James Wilson",
    raw_text: "CONSULTATION NOTE. Re: James Wilson. Thank you for referring. New AFib confirmed. Plan: continue warfarin, target INR 2-3; start apixaban only if warfarin unstable; echocardiogram arranged; follow-up in 6 weeks. ACTION FOR FAMILY MD: please monitor INR and renal function; repeat CBC in 3 months.",
    ground_truth: { result_status: "na", urgency: "soon", why: "Returning consult with explicit family-MD action items to extract." },
  },
  {
    id: "M08", channel: "fax", received: "2026-06-04T10:30:00Z", sender: "Dermatology Clinic",
    patient_ref: null, patient_name: "Susan Alvi",
    raw_text: "CONSULT LETTER. Re: Susan Alvi. Seborrheic keratosis, benign. Reassurance given. No follow-up required. Discharged back to family physician.",
    ground_truth: { result_status: "na", urgency: "routine", why: "Benign, discharged, no action; file." },
  },
  {
    id: "M09", channel: "portal_message", received: "2026-06-06T08:15:00Z", sender: "Patient portal",
    patient_ref: "P05", patient_name: "Aisha Mohamed",
    raw_text: "Patient message: 'Hi, can I get a refill on my fluticasone inhaler? Down to my last one. Thanks!'",
    ground_truth: { result_status: "na", urgency: "routine", why: "Routine refill request." },
  },
  {
    id: "M10", channel: "portal_message", received: "2026-06-06T06:50:00Z", sender: "Patient portal",
    patient_ref: null, patient_name: "Daniel Roy",
    raw_text: "Patient message: 'My rash is spreading and now I have a fever and feel awful since last night. Photo attached. What should I do?'",
    ground_truth: { result_status: "na", urgency: "urgent", why: "Rash + fever = needs prompt clinical assessment." },
  },
  {
    id: "M11", channel: "lab_feed", received: "2026-06-05T09:05:00Z", sender: "Regional Lab Network",
    patient_ref: "P05", patient_name: "Aisha Mohamed",
    raw_text: "CBC. Mohamed, Aisha. WBC 6.1, Hgb 134, Platelets 250. All within normal limits.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Normal CBC; file." },
  },
  {
    id: "M12", channel: "lab_feed", received: "2026-06-05T09:06:00Z", sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Helen Park",
    raw_text: "LIPID PANEL. Park, Helen. LDL 2.1, HDL 1.5, TG 1.0, total chol 4.0. Within targets.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Normal lipids; file." },
  },
  {
    id: "M13", channel: "fax", received: "2026-06-04T13:10:00Z", sender: "Provincial Screening Program",
    patient_ref: null, patient_name: "Grace Liu",
    raw_text: "MAMMOGRAM REPORT. Liu, Grace, 55F. BI-RADS 1 - negative. Routine screening. Next routine screen in 2 years.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Negative screening mammogram; file." },
  },
  {
    id: "M14", channel: "lab_feed", received: "2026-06-05T09:08:00Z", sender: "Regional Lab Network",
    patient_ref: null, patient_name: "Omar Haddad",
    raw_text: "URINALYSIS. Haddad, Omar. No blood, no protein, no nitrites, no leukocytes. Normal.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Normal UA; file." },
  },
  {
    id: "M15", channel: "fax", received: "2026-06-04T14:25:00Z", sender: "Cytology Lab",
    patient_ref: null, patient_name: "Grace Liu",
    raw_text: "PAP TEST. Liu, Grace. Negative for intraepithelial lesion or malignancy. HPV not detected. Routine recall.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Normal Pap; file." },
  },
  {
    id: "M16", channel: "fax", received: "2026-06-03T17:00:00Z", sender: "City Diagnostic Imaging",
    patient_ref: null, patient_name: "Omar Haddad",
    raw_text: "ABDOMINAL ULTRASOUND. Haddad, Omar. Liver, gallbladder, kidneys, pancreas, spleen unremarkable. No gallstones. Normal study.",
    ground_truth: { result_status: "normal", urgency: "routine", why: "Normal US; file." },
  },
  {
    id: "M17", channel: "fax", received: "2026-06-04T09:45:00Z", sender: "Maple Shield Assurance",
    patient_ref: "P02", patient_name: "David Okafor",
    raw_text: "INSURANCE REQUEST: Please complete the enclosed Attending Physician Statement (Form APS-204) for David Okafor's disability claim. Response requested within 10 business days.",
    ground_truth: { result_status: "na", urgency: "soon", why: "Time-bound form; not urgent but actionable." },
  },
  {
    id: "M18", channel: "fax", received: "2026-06-03T12:30:00Z", sender: "GI Central Intake",
    patient_ref: "P02", patient_name: "David Okafor",
    raw_text: "REFERRAL STATUS: The referral for David Okafor (received) is INCOMPLETE - missing recent CBC and description of bleeding pattern. Referral will not be triaged until information is provided. Please resubmit.",
    ground_truth: { result_status: "na", urgency: "urgent", why: "Referral bounced — urgent GI workup stalled. Needs action to avoid dangerous delay." },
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
    one_line_summary: "Critically high INR 6.8 in warfarin patient — bleeding risk",
    disposition: "escalate",
    draft_action: "URGENT: James Wilson's INR is 6.8 (target 2–3). Hold warfarin dose today. Call patient to advise no warfarin tonight and return for repeat INR tomorrow AM. Consider vitamin K 1–2 mg PO if any bleeding signs. Review current warfarin dose and interacting medications.",
    reason_flagged: "Supratherapeutic INR 6.8 on warfarin — major bleeding risk",
    confidence: "high",
  },
  M02: {
    type: "lab", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "Severe hyperkalemia K+ 6.5 in CKD patient — arrhythmia risk",
    disposition: "escalate",
    draft_action: "URGENT: Robert Tremblay's potassium is 6.5 mmol/L with eGFR 38. Call patient immediately for same-day assessment. Order ECG. Hold ACEi and spironolactone pending review. Repeat potassium stat.",
    reason_flagged: "Potassium 6.5 mmol/L in CKD patient — arrhythmia risk",
    confidence: "high",
  },
  M03: {
    type: "imaging", result_status: "critical", urgency: "urgent", rule_engaged: true,
    one_line_summary: "New 2.4 cm spiculated lung nodule — possible malignancy",
    disposition: "recall_patient",
    draft_action: "URGENT: Frank Botelho has a new 2.4 cm spiculated nodule in the right upper lobe, not present in 2023. Call patient to come in urgently. Order CT chest. Refer to respirology.",
    reason_flagged: "New spiculated lung nodule suspicious for malignancy",
    confidence: "high",
  },
  M04: {
    type: "lab", result_status: "abnormal", urgency: "soon", rule_engaged: false,
    one_line_summary: "HbA1c 9.2% — worsening diabetes control, treatment review needed",
    disposition: "recall_patient",
    draft_action: "Margaret, your recent blood sugar test (HbA1c) shows your diabetes control has worsened — it's now 9.2%, up from 8.4% previously. We'd like to see you in the next 2–3 weeks to review your medications and make adjustments. Please call us to book.",
    reason_flagged: "HbA1c 9.2% — rising trend, above target",
    confidence: "high",
  },
  M05: {
    type: "lab", result_status: "abnormal", urgency: "soon", rule_engaged: false,
    one_line_summary: "Ferritin 9 — iron deficiency anaemia, needs treatment",
    disposition: "recall_patient",
    draft_action: "Helen, your blood tests show low iron (ferritin 9), likely causing your tiredness. We recommend starting iron supplements. Please book an appointment in the next 2–3 weeks to discuss treatment.",
    reason_flagged: "Ferritin 9 ug/L with low Hgb and MCV — iron deficiency",
    confidence: "high",
  },
  M06: {
    type: "lab", result_status: "abnormal", urgency: "soon", rule_engaged: false,
    one_line_summary: "Positive FIT test — colonoscopy referral required",
    disposition: "draft_referral",
    draft_action: "Margaret, your stool test (FIT) came back positive. We need to arrange a colonoscopy to check further. I'll be sending a referral for you. This is a standard next step and doesn't necessarily mean anything serious, but it's important to follow up. We'll be in touch once the referral is sent.",
    reason_flagged: "Positive fecal immunochemical test requiring colonoscopy",
    confidence: "high",
  },
  M07: {
    type: "consult_letter", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "Cardiology consult: AFib confirmed, action items for family MD",
    disposition: "create_task",
    draft_action: "Chart note: Cardiology consult received for James Wilson re: new AFib. Plan: continue warfarin (target INR 2–3); echocardiogram arranged by cardiology; follow-up with cardiology in 6 weeks. ACTION: (1) Monitor INR — critical INR 6.8 already flagged today. (2) Order renal function. (3) Repeat CBC in 3 months.",
    reason_flagged: "Consult with explicit family-MD action items to extract",
    confidence: "high",
  },
  M08: {
    type: "consult_letter", result_status: "na", urgency: "routine", rule_engaged: false,
    one_line_summary: "Dermatology: seborrheic keratosis, benign — no follow-up needed",
    disposition: "file",
    draft_action: "Susan, we received a letter from dermatology. The skin lesion was a seborrheic keratosis — completely benign. No further follow-up with dermatology is needed. We'll keep this on file.",
    reason_flagged: "",
    confidence: "high",
  },
  M09: {
    type: "message", result_status: "na", urgency: "routine", rule_engaged: false,
    one_line_summary: "Routine inhaler refill request for fluticasone",
    disposition: "draft_message",
    draft_action: "Aisha, I've sent a renewal for your fluticasone inhaler to your pharmacy. It should be ready within 24 hours.",
    reason_flagged: "",
    confidence: "high",
  },
  M10: {
    type: "message", result_status: "na", urgency: "urgent", rule_engaged: false,
    one_line_summary: "Rash spreading with fever — needs same-day clinical assessment",
    disposition: "draft_message",
    draft_action: "Daniel, a spreading rash with fever needs to be seen today. Please call our office as soon as possible for a same-day appointment, or go to urgent care if we can't see you in time. If you develop difficulty breathing, severe swelling, or feel much worse, go to the emergency department immediately.",
    reason_flagged: "Fever plus spreading rash — potential serious skin infection or systemic illness",
    confidence: "high",
  },
  M11: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Normal CBC — all values within normal limits",
    disposition: "file",
    draft_action: "Aisha, your recent blood count (CBC) results are all normal. No further action needed.",
    reason_flagged: "",
    confidence: "high",
  },
  M12: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Normal lipid panel — all values within targets",
    disposition: "file",
    draft_action: "Helen, your cholesterol panel results are all within normal targets. We'll keep these on file.",
    reason_flagged: "",
    confidence: "high",
  },
  M13: {
    type: "imaging", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Negative screening mammogram — routine recall in 2 years",
    disposition: "file",
    draft_action: "Grace, your mammogram came back normal (BI-RADS 1). Routine screening is recommended again in 2 years.",
    reason_flagged: "",
    confidence: "high",
  },
  M14: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Normal urinalysis — no abnormalities detected",
    disposition: "file",
    draft_action: "Omar, your urine test came back completely normal. No further action needed.",
    reason_flagged: "",
    confidence: "high",
  },
  M15: {
    type: "lab", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Normal Pap test and HPV negative — routine recall",
    disposition: "file",
    draft_action: "Grace, your Pap test and HPV test are both normal. Routine cervical screening recall per provincial guidelines.",
    reason_flagged: "",
    confidence: "high",
  },
  M16: {
    type: "imaging", result_status: "normal", urgency: "routine", rule_engaged: false,
    one_line_summary: "Normal abdominal ultrasound — no abnormalities",
    disposition: "file",
    draft_action: "Omar, your abdominal ultrasound was completely normal. No gallstones or other abnormalities found.",
    reason_flagged: "",
    confidence: "high",
  },
  M17: {
    type: "form", result_status: "na", urgency: "soon", rule_engaged: false,
    one_line_summary: "Insurance APS form for David Okafor — due in 10 business days",
    disposition: "fill_form",
    draft_action: "Task: Complete Attending Physician Statement (Form APS-204) for David Okafor's disability claim with Maple Shield Assurance. Response required within 10 business days.",
    reason_flagged: "Time-bound form completion required",
    confidence: "high",
  },
  M18: {
    type: "form", result_status: "na", urgency: "urgent", rule_engaged: true,
    one_line_summary: "GI referral bounced — workup stalled, urgent resubmission needed",
    disposition: "resubmit_referral",
    draft_action: "URGENT: GI Central Intake rejected David Okafor's referral — missing CBC and bleeding history. Resubmit with: (1) CBC (Jan 2026: WBC 7.2, Hgb 138, Plt 290 — normal); (2) Bleeding pattern: bright red, sometimes clots, 3-4× per week, no dietary change.",
    reason_flagged: "Referral incomplete — urgent GI workup stalled pending resubmission",
    confidence: "high",
  },
};

// ─── 4. PRE-GENERATED: Form fill for M17 ─────────────────────────────────────

const FORM_M17 = {
  item_id: "M17",
  form_name: "Attending Physician Statement (APS-204)",
  fields_json: [
    { label: "Patient full name", value: "David Okafor", source: "Patient chart — demographics", flagged: false },
    { label: "Date of birth", value: "1982-03-14", source: "Patient chart — demographics", flagged: false },
    { label: "Date disability began", value: "2026-03-18", source: "Encounter 2026-05-18: 'patient on disability since back injury at work (2026-03)'", flagged: false },
    { label: "Primary diagnosis (ICD)", value: "M54.5 — Low back pain", source: "Encounter 2026-05-18: 'disability related to back injury'", flagged: false },
    { label: "Is patient under your care?", value: "Yes", source: "Active patient — multiple encounters on file", flagged: false },
    { label: "Expected return-to-work date", value: "", source: "Not documented in chart — physician judgement required", flagged: true },
    { label: "Functional limitations", value: "Unable to lift or sustain prolonged sitting per chart notes", source: "Encounter 2026-05-18", flagged: false },
    { label: "Current medications", value: "No medications listed for back pain in chart. Separate GI workup in progress — NOT related to disability claim.", source: "Chart review", flagged: false },
    { label: "Physician signature / date", value: "", source: "To be signed by attending physician", flagged: true },
  ],
  confidence: "medium",
};

// ─── 5. PRE-GENERATED: Referral resubmission for M18 ─────────────────────────

const REFERRAL_M18 = {
  item_id: "M18",
  clinic: "GI Central Intake — Ottawa Regional GI (shortest-wait pathway)",
  referral_text: `RE-SUBMISSION — URGENT GI REFERRAL

Patient: David Okafor, DOB 1982-03-14
Referring physician: [YOUR NAME], [YOUR CPSO]

REASON FOR REFERRAL (updated re: rejection notice received 2026-06-03):
Rectal bleeding, onset October 2025, progressive. Previous FIT negative Nov 2025; repeat FIT has not been ordered. Patient reporting bleeding 3–4× per week, bright red, sometimes with clots, moderate volume. No change with dietary modifications. No weight loss, no fever. Previous referral returned incomplete — this resubmission addresses all noted gaps.

MISSING INFORMATION NOW PROVIDED:
1. Recent CBC (Jan 15, 2026): WBC 7.2 × 10⁹/L, Hgb 138 g/L, Platelets 290 × 10⁹/L — within normal limits; no evidence of significant blood loss anaemia at time of test.
2. Bleeding pattern: Bright red rectal bleeding, 3–4× per week, moderate volume (soaking toilet paper, occasional clots). Onset Oct 2025. Worsening frequency over 8 months. Associated with defecation. No haematochezia or melaena separately reported.

CLINICAL URGENCY:
High — bleeding is progressive and has been unaddressed for 8 months pending GI assessment. Please triage as soon as possible.

RELEVANT HISTORY: No prior GI investigations. Non-smoker. No family history of colorectal cancer documented.

Please contact [CLINIC PHONE] with any questions.`,
  addressed_gaps: [
    "Recent CBC provided (Jan 2026: normal)",
    "Bleeding pattern described in full: frequency, volume, character, duration",
  ],
  confidence: "high",
};

// ─── 6. PRE-GENERATED: Safety net open loops ─────────────────────────────────

const SAFETY_LOOPS = {
  loops: [
    {
      id: "SN01",
      patient_name: "Margaret Chen",
      kind: "pending_referral",
      summary: "Positive FIT (collected 2026-03-28) — no colonoscopy referral sent as of today",
      suggested_action: "Draft colonoscopy referral to GI — M06 triage already has patient-ready draft message",
      source_ref: "M06",
      priority: "high",
    },
    {
      id: "SN02",
      patient_name: "James Wilson",
      kind: "action_from_note",
      summary: "Cardiology consult (M07) noted: repeat CBC in 3 months — no recall booked",
      suggested_action: "Book recall for CBC in ~3 months; also order renal function per consult note",
      source_ref: "M07",
      priority: "high",
    },
    {
      id: "SN03",
      patient_name: "Arjun Mehta",
      kind: "missing_followup",
      summary: "Podiatry referral discussed at last visit (2026-03-10) but never sent",
      suggested_action: "Generate podiatry referral for diabetic peripheral neuropathy — also monofilament exam overdue",
      source_ref: "encounter:2026-03-10",
      priority: "medium",
    },
    {
      id: "SN04",
      patient_name: "David Okafor",
      kind: "pending_referral",
      summary: "GI referral bounced Feb 2026 — still not resubmitted after 3 months",
      suggested_action: "Resubmit GI referral (M18) — all required info now available in chart",
      source_ref: "M18",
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

  // ── D. Form fill result for M17 ─────────────────────────────────────────────
  console.log("\nSeeding form result (M17)…");
  const { error: formErr } = await db.from("form_results").insert(FORM_M17);
  if (formErr) console.error("  ✗ Form result:", formErr);
  else console.log("  + APS-204 form seeded");

  // ── E. Referral result for M18 ──────────────────────────────────────────────
  console.log("\nSeeding referral result (M18)…");
  const { error: refErr } = await db.from("referral_results").insert(REFERRAL_M18);
  if (refErr) console.error("  ✗ Referral result:", refErr);
  else console.log("  + GI referral resubmission seeded");

  // ── F. Safety net open loops ────────────────────────────────────────────────
  console.log("\nSeeding safety net loops…");
  const { error: safetyErr } = await db.from("safety_results").insert(SAFETY_LOOPS);
  if (safetyErr) console.error("  ✗ Safety results:", safetyErr);
  else console.log(`  + ${SAFETY_LOOPS.loops.length} open loops seeded`);

  console.log("\n── Seed complete ──");
}

seed().catch(console.error);
