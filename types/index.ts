// ─── Inbox / Triage (from Inflow) ───────────────────────────────────────────

export type TriageState = "untriaged" | "triaging" | "triaged" | "actioned" | "escalated" | "snoozed";
export type ResultStatus = "normal" | "abnormal" | "critical" | "na";
export type Urgency = "routine" | "soon" | "urgent";
export type Disposition = "file" | "recall_patient" | "draft_message" | "create_task" | "forward" | "escalate" | "fill_form" | "resubmit_referral" | "draft_referral";
export type ItemType = "lab" | "imaging" | "consult_letter" | "form" | "message" | "other";

export interface GroundTruth {
  result_status: ResultStatus;
  urgency: Urgency;
  why: string;
}

export interface InboxItem {
  id: string;
  channel: string;
  received: string;
  sender: string;
  patient_ref: string | null;
  patient_name: string;
  patient_uuid: string | null;
  raw_text: string;
  ground_truth: GroundTruth;
}

export interface TriageResult {
  id: string;
  item_id: string;
  type: ItemType;
  result_status: ResultStatus;
  urgency: Urgency;
  one_line_summary: string;
  disposition: Disposition;
  draft_action: string;
  reason_flagged: string;
  confidence: "high" | "medium" | "low";
  rule_engaged: boolean;
  generated_at: string;
}

export interface TriageAction {
  id: string;
  item_id: string;
  triage_result_id: string;
  decision: "actioned" | "escalated" | "snoozed";
  acted_at: string;
}

// ─── Patients / Encounters (from Throughline) ────────────────────────────────

export type EncounterSource = "visit" | "ai_scribe" | "phone";

export interface Patient {
  id: string;
  name: string;
  age: number;
  sex: string;
}

export interface Encounter {
  id: string;
  patient_id: string;
  date: string;
  source: EncounterSource;
  note: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  visit_date: string;
  visit_time: string;
  agenda: string;
  patient: Patient;
  encounter_count: number;
}

export interface Topic {
  topic: string;
  last_touchpoint: string;
  story_so_far: string;
  tried: string[];
  open_threads: string[];
  suggested_actions: string[];
  sources: string[];
}

export interface Brief {
  topics: Topic[];
  also_worth_noting: string[];
}

export interface BriefRecord {
  id: string;
  appointment_id: string;
  generated_at: string;
  brief_json: Brief;
  accepted_actions: Record<string, "yes" | "no">;
}

// ─── Form fill ───────────────────────────────────────────────────────────────

export interface FormField {
  label: string;
  value: string;
  source: string;
  flagged: boolean;
}

export interface FormResult {
  id: string;
  item_id: string;
  form_name: string;
  fields: FormField[];
  confidence: "high" | "medium" | "low";
  generated_at: string;
}

// ─── Referral ────────────────────────────────────────────────────────────────

export interface ReferralResult {
  id: string;
  item_id: string;
  clinic: string;
  referral_text: string;
  addressed_gaps: string[];
  confidence: "high" | "medium" | "low";
  generated_at: string;
}

// ─── Safety net ──────────────────────────────────────────────────────────────

export type LoopKind = "missing_followup" | "pending_referral" | "overdue_task" | "action_from_note";

export interface OpenLoop {
  id: string;
  patient_id: string;
  patient_name: string;
  kind: LoopKind;
  summary: string;
  suggested_action: string;
  source_ref: string;
  priority: "high" | "medium" | "low";
}

export interface SafetyResult {
  loops: OpenLoop[];
  generated_at: string;
}

// ─── Task queue (connective tissue) ──────────────────────────────────────────

export type TaskSourceKind = "triage" | "form" | "referral" | "safety" | "consult";
export type TaskStatus = "open" | "done" | "snoozed";
export type TaskAssignee = "MD" | "nurse" | "MOA";

export interface Task {
  id: string;
  source_kind: TaskSourceKind;
  source_id: string | null;
  patient_id: string | null;
  patient_name: string;
  title: string;
  body: string;
  assignee: TaskAssignee;
  status: TaskStatus;
  confidence: "high" | "medium" | "low";
  created_at: string;
}
