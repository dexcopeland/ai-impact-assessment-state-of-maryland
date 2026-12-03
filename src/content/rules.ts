import type { MitigationDef } from "./types";

export const EVIDENCE_CHECK = {
  proposed: true,
  minWords: 5,
  rejectExact: [
    "yes",
    "done",
    "n/a",
    "na",
    "tbd",
    "see above",
    "in place",
    "complete",
    "we do this",
    "ok",
    "none",
  ],
};

export const TOKEN_EVIDENCE_NOTE =
  "Proposed rule: blank or token evidence on a strongest statement (under 5 words, or a token such as yes, done, or see above) drops that item to Partial or Partly in place and raises a follow-up. This is not a fact check.";

/** Criterion items whose unknown answer is Partial, not Gap (v18 C5). */
export const C5_PARTIAL_UNKNOWN = new Set(["12d", "12e"]);

export const RIGHTS_AREAS = [
  "benefits_services",
  "housing",
  "money_legal_rights",
  "jobs",
  "policing_corrections_supervision",
  "investigations",
  "identifying_people",
  "automated_enforcement_tickets",
  "speech_assembly_religion",
  "privacy",
];

export const SAFETY_AREAS = ["health", "safety", "critical_infrastructure"];

export const G1_AREAS = ["benefits_services", "health", "housing", "money_legal_rights", "jobs"];

export const G3_AREAS = [
  "policing_corrections_supervision",
  "investigations",
  "identifying_people",
  "automated_enforcement_tickets",
];

export const G6_AREAS = [
  "benefits_services",
  "health",
  "housing",
  "money_legal_rights",
  "jobs",
  "policing_corrections_supervision",
  "investigations",
];

export const AREAS: { id: string; label: string }[] = [
  { id: "benefits_services", label: "Benefits or public services" },
  { id: "health", label: "Health or access to health care" },
  { id: "housing", label: "Housing" },
  { id: "money_legal_rights", label: "Money or legal rights" },
  { id: "jobs", label: "Jobs or employment" },
  { id: "safety", label: "People's physical safety" },
  { id: "critical_infrastructure", label: "Critical infrastructure" },
  { id: "policing_corrections_supervision", label: "Police, corrections or community supervision" },
  { id: "investigations", label: "Investigations" },
  { id: "identifying_people", label: "Identifying people" },
  {
    id: "automated_enforcement_tickets",
    label: "Automated enforcement that leads to tickets or citations",
  },
  {
    id: "regulatory_inspection",
    label: "Inspections by a non-police agency, such as fire, health or building",
  },
  { id: "speech_assembly_religion", label: "Speech, assembly or religion" },
  { id: "privacy", label: "Privacy" },
  { id: "none", label: "None of these" },
  { id: "unknown", label: "Unknown" },
];

export const DATA_TYPES: { id: string; label: string; suggests: string }[] = [
  { id: "public_data", label: "Public data only", suggests: "L1" },
  { id: "internal_data", label: "Internal agency data that is not personal", suggests: "L2" },
  { id: "personal_info", label: "Personal information", suggests: "L3" },
  { id: "health", label: "Health information", suggests: "L3" },
  { id: "precise_location", label: "Precise location", suggests: "L3" },
  { id: "student_records", label: "Student records", suggests: "L3" },
  { id: "payment", label: "Payment data", suggests: "L3" },
  {
    id: "abuse_details",
    label: "Details of abuse, stalking or a protective order",
    suggests: "L3",
  },
  { id: "criminal_justice", label: "Criminal justice information", suggests: "L4" },
  { id: "tax_fti", label: "Federal tax information", suggests: "L4" },
  { id: "unknown", label: "Unknown", suggests: "L3" },
];

export const OVERLAYS: { id: string; label: string }[] = [
  { id: "HIPAA", label: "HIPAA" },
  { id: "FERPA", label: "FERPA" },
  { id: "CJIS", label: "CJIS" },
  { id: "IRS_PUB_1075", label: "IRS Publication 1075" },
  { id: "SSA", label: "SSA" },
  { id: "other", label: "Another overlay" },
  { id: "none", label: "None" },
  { id: "unknown", label: "Unknown" },
];

export const LEVEL_LABEL: Record<string, string> = {
  L1: "Level 1",
  L2: "Level 2",
  L3: "Level 3",
  L4: "Level 4",
  unknown: "Unknown",
};

export const LEVEL_SAFEGUARD: Record<string, string> = {
  L1: "Level 1 Public: no protection from unauthorized disclosure is needed for public release. Integrity and availability still need protection as the system requires [P3].",
  L2: "Level 2 Protected/Internal Use Only: access limited to authorized staff, and data encrypted at rest and in transit [P3] [P4] [P5].",
  L3: "Level 3 Confidential: authorized users only, encryption at rest and in transit, use only for the purpose collected, and a PTA (PIA if the State Chief Privacy Officer directs) [P3] [P4].",
  L4: "Level 4 Restricted: authorized users who meet the regulatory requirements only, encryption at rest and in transit, and the stricter overlay controls for the full lifecycle [P3] [P4].",
};

/** Prohibited Uses, Responsible AI Policy, Version 1.0, Date Issued 05/23/25. Labels are the published sentences. */
export const PROHIBITED: { id: string; label: string }[] = [
  {
    id: "covert_or_realtime_biometric_id_no_consent",
    label:
      "Real-time and covert biometric identification: The live identification of an individual using technologies including, but not limited to, facial recognition and iris scanning without that individual's knowledge or meaningful consent.",
  },
  {
    id: "emotion_analysis",
    label:
      "Emotion analysis: The use of computer vision techniques to classify human facial expressions, body movements, or language into emotions or sentiments (e.g., positive, negative, neutral, happy, angry).",
  },
  {
    id: "fully_automated_unacceptable_risk",
    label:
      "Fully automated decisions (e.g., Agentic AI) that specifically fall under the use cases of \u201cUnacceptable Risk\u201d outlined above.",
  },
  {
    id: "social_scoring",
    label:
      "Social scoring: The use of AI systems to track and classify individuals based on their behaviors, socioeconomic status, or personal characteristics.",
  },
  {
    id: "cognitive_behavioral_manipulation",
    label: "Cognitive behavioral manipulation of people or specific vulnerable groups.",
  },
];

export const MITIGATIONS: MitigationDef[] = [
  {
    id: "M-PROHIBITED",
    title: "Resolve the prohibited use before any use",
    action:
      "Your agency must check the use case against each prohibited use in the Responsible AI Policy. Flag any match for DoIT review. Your agency must stop using AI that becomes an Unacceptable Risk or no longer meets requirements. If stopping would disrupt services, give DoIT a remediation plan.",
    owner: "Agency Lead",
    sources: ["AIRF-TIR-04", "AIRF-GOV-07"],
    remaining:
      "The function could return in a later version unless it is re-checked at each change.",
    rpOnly: false,
    timing: "TN",
    capBand: 0,
  },
  {
    id: "M-REVIEW",
    title: "Human review of each output before it takes effect",
    action:
      "Your agency must have a trained person make each decision that affects someone's rights or services. The AI may inform but not decide. Your agency must be able to override, pause, or turn off the AI quickly. Name who can do it.",
    owner: "Business owner",
    sources: ["AIRF-HUM-01", "AIRF-HUM-06"],
    remaining:
      "Reviewers can still follow the output too readily. Override records show whether the review is real.",
    rpOnly: false,
    timing: "TN",
    capBand: 2,
  },
  {
    id: "M-TRAIN",
    title: "Written instructions and training",
    action:
      "Your agency must train staff before they use, build, or oversee AI. Training must cover State AI policy, data levels, and the AI's limits. Your agency must teach staff what the AI does poorly. Staff must check AI output before they rely on it.",
    owner: "Business owner",
    sources: ["AIRF-GOV-06", "AIRF-HUM-05"],
    remaining:
      "Staff can still use the AI system outside the assessed purpose if the instructions are not followed.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-NOTICE",
    title: "AI notice and a contact path to a person",
    action:
      "Your agency must tell people when they interact with AI or when AI helps make a decision about them. Use plain language.",
    owner: "Business owner",
    sources: ["AIRF-HUM-02"],
    remaining: "People can still miss the notice if it is not at the point of the decision.",
    rpOnly: false,
    timing: "TN",
    capBand: 2,
  },
  {
    id: "M-CONTEST",
    title: "A way to correct data and challenge a result",
    action:
      "Your agency must give people a way to report AI problems and appeal AI-supported decisions. Review reports and act on them.",
    owner: "Business owner",
    sources: ["AIRF-HUM-03"],
    remaining: "A challenge path that is slow or hard to find leaves the bad result in place.",
    rpOnly: false,
    timing: "TN",
    capBand: 2,
  },
  {
    id: "M-LANG",
    title: "Language access",
    action:
      "Your agency must tell people when they interact with AI or when AI helps make a decision about them. Use plain language. Your agency must assess how the AI could affect civil rights and civil liberties. Also assess effects on equal opportunity, access to critical resources, and privacy.",
    owner: "Business owner",
    sources: ["AIRF-HUM-02", "AIRF-IMP-03"],
    remaining: "People can still be left out if a language they use is not offered.",
    rpOnly: false,
    timing: "TN",
    capBand: 1,
  },
  {
    id: "M-ACCESS",
    title: "An access path that fits each named group",
    action:
      "Your agency must assess how the AI could affect civil rights and civil liberties. Also assess effects on equal opportunity, access to critical resources, and privacy.",
    owner: "Business owner",
    sources: ["AIRF-IMP-03"],
    remaining: "A path that exists only on paper does not help the group if they cannot reach it.",
    rpOnly: false,
    timing: "TN",
    capBand: 1,
  },
  {
    id: "M-ABUSE",
    title: "Quick exit, no saved history and safe notices",
    action:
      "Your agency must assess how the AI could harm people's safety or well-being. Plan how to prevent each serious harm.",
    owner: "Agency privacy lead",
    sources: ["AIRF-IMP-04"],
    remaining: "A shared device can still reveal use if one of the three controls is missing.",
    rpOnly: false,
    timing: "TN",
    capBand: 0,
  },
  {
    id: "M-DATAQ",
    title: "Record sources, check quality and limit retrieval",
    action:
      "Your agency must map every data flow in the AI system. Include prompts, outputs, logs, retrieval sources, and training data. Your agency must make sure the AI only uses data the current user is allowed to see. Apply this to search and retrieval sources. Also record those sources, check quality on a set schedule, and let only named roles change training or reference data.",
    owner: "Business owner",
    sources: ["AIRF-DAT-01", "AIRF-DAT-05"],
    remaining: "Bad or changed source data can still flow into outputs between checks.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-ENCRYPT",
    title: "Encryption and access limits",
    action:
      "Your agency must protect AI data to its classified level. Use encryption, a retention schedule, and the extra controls Level 3 and 4 require.",
    owner: "Agency information security",
    sources: ["AIRF-DAT-04"],
    remaining: "Keys and accounts still need care after encryption is in place.",
    rpOnly: false,
    timing: "TN",
    capBand: 2,
  },
  {
    id: "M-PRIVACY",
    title: "Privacy review and retention",
    action:
      "Your agency must complete a Privacy Threshold Analysis for the AI. Complete a Privacy Impact Assessment when the analysis or the tier requires one. Your agency must protect AI data to its classified level. Use encryption, a retention schedule, and the extra controls Level 3 and 4 require.",
    owner: "Agency privacy lead",
    sources: ["AIRF-IMP-08", "AIRF-DAT-04"],
    remaining:
      "A finished PTA does not by itself fix a later change in the data the AI system uses.",
    rpOnly: false,
    timing: "TN",
    capBand: 2,
  },
  {
    id: "M-NOTRAIN",
    title: "Contract ban on training on State data",
    action:
      "Your agency must use a private tenant for AI that handles non-public data. The provider must not train outside models on State data.",
    owner: "Procurement officer",
    sources: ["AIRF-DAT-03"],
    remaining: "A ban that is not in the signed contract can be dropped before award.",
    rpOnly: false,
    timing: "TC",
    capBand: 2,
  },
  {
    id: "M-CONTRACT",
    title: "Contract duties and notice terms",
    action:
      "Your agency must put AI terms in the contract. Cover State AI policy, data use limits, breach notice, and notice of model changes. The vendor must report AI incidents fast enough for you to tell the Maryland SOC within one hour. Your agency must get AI security evidence from the vendor before it buys or turns on an AI product. Vendor statements earn partial credit only. They never close an item on their own.",
    owner: "Procurement officer",
    sources: ["AIRF-TPR-04", "AIRF-TPR-01"],
    remaining: "A certificate whose scope does not cover this product does not show these terms.",
    rpOnly: true,
    timing: "TC",
    capBand: 2,
  },
  {
    id: "M-IMPACT",
    title: "Written analysis of misuse, failure and harm",
    action:
      "Your agency must assess how the AI could affect civil rights and civil liberties. Also assess effects on equal opportunity, access to critical resources, and privacy. Your agency must assess how the AI could harm people's safety or well-being. Plan how to prevent each serious harm. Your agency must compare the AI's benefits and costs with a non-AI option. Record why AI is the right choice.",
    owner: "Business owner",
    sources: ["AIRF-IMP-03", "AIRF-IMP-04", "AIRF-IMP-09"],
    remaining: "A written list can still miss a harm that shows up only in use.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-ACCURACY",
    title: "Accuracy testing and drift monitoring",
    action:
      "Your agency must test how often the AI gives wrong or made-up answers. Fix the AI or limit its use if results fail. Your agency must monitor the AI after launch for errors, drift, and complaints. Act when results fall below your thresholds.",
    owner: "Business owner",
    sources: ["AIRF-TEV-02", "AIRF-TEV-04"],
    remaining: "Results can still drift after a model update if the next test is late.",
    rpOnly: false,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-BIAS",
    title: "Bias testing on a Maryland-like population",
    action:
      "Your agency must test the AI for bias before launch and on a set schedule. Fix or document any unfair result.",
    owner: "Business owner",
    sources: ["AIRF-IMP-06"],
    remaining: "A single test does not show whether differences grow after launch.",
    rpOnly: false,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-LOG",
    title: "Logging and scheduled re-testing",
    action:
      "Your agency must log AI errors, fallbacks, and near misses. Review them on a schedule and fix the causes. Your agency must monitor the AI after launch for errors, drift, and complaints. Act when results fall below your thresholds. Your agency must pin the model version it uses. Test and review before you switch to a new model or version.",
    owner: "Agency information security",
    sources: ["AIRF-INC-05", "AIRF-TEV-04", "AIRF-MDL-07"],
    remaining: "Logs that omit the model version make it hard to trace a bad output.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-SEC",
    title: "Threat model and security testing",
    action:
      "Your agency must test the AI it builds for security flaws before launch. Tests must cover prompt injection and unsafe handling of AI output. Your agency must check AI inputs and outputs against set rules. Block or clean output before another system uses it.",
    owner: "Agency information security",
    sources: ["AIRF-SDL-01", "AIRF-SDL-04"],
    remaining: "A test covers the threats that were in scope. A new connection can open another.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-OWNER",
    title: "Named incident and reassessment owner",
    action:
      "Your agency must name one person who is accountable for each AI use case. That person keeps the use case record up to date. Your agency must report suspected or confirmed AI security and privacy incidents to the Maryland SOC and the SCISO. Report within one hour of discovery, before telling anyone else. Use the SOC's online form first, then soc@maryland.gov, then 410-697-9700, option 5.",
    owner: "Agency Lead",
    sources: ["AIRF-GOV-01", "AIRF-INC-01"],
    remaining:
      "A named role still needs time and a written process to act when an incident happens.",
    rpOnly: false,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-INCIDENT",
    title: "Incident notice and a staff concerns channel",
    action:
      "Your agency must report suspected or confirmed AI security and privacy incidents to the Maryland SOC and the SCISO. Report within one hour of discovery, before telling anyone else. Use the SOC's online form first, then soc@maryland.gov, then 410-697-9700, option 5. Your agency must report to the Maryland SOC when a high-risk AI may have harmed people. Follow AIRF-INC-01, then help DoIT guide those people. Your agency must give people a way to report AI problems and appeal AI-supported decisions. Review reports and act on them.",
    owner: "Agency Lead",
    sources: ["AIRF-INC-01", "AIRF-INC-03", "AIRF-HUM-03"],
    remaining: "Notice that is slow or easy to miss leaves people exposed after an incident.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-CHANGE",
    title: "Re-check triggers and a retirement plan",
    action:
      "Your agency must reopen the assessment when a reassessment trigger occurs. Ask again only the controls the change affects. Your agency must stop using AI that becomes an Unacceptable Risk or no longer meets requirements. If stopping would disrupt services, give DoIT a remediation plan. Your agency must pin the model version it uses. Test and review before you switch to a new model or version.",
    owner: "Business owner",
    sources: ["AIRF-INC-04", "AIRF-GOV-07", "AIRF-MDL-07"],
    remaining:
      "A trigger that is not written into procedure is easy to skip when a vendor ships an update.",
    rpOnly: true,
    timing: "TW",
    capBand: 2,
  },
  {
    id: "M-ONGOING",
    title: "Keep monitoring, audits and yearly reassessment",
    action:
      "Your agency must repeat the impact assessment at least once a year for high-risk AI. Repeat it sooner when a reassessment trigger occurs. Your agency must monitor the AI after launch for errors, drift, and complaints. Act when results fall below your thresholds.",
    owner: "Agency Lead",
    sources: ["AIRF-IMP-07", "AIRF-TEV-04"],
    remaining: "Checks that stop after launch will miss drift and new uses.",
    rpOnly: false,
    timing: "TO",
    capBand: 9,
  },
];

export const MITIGATION_BY_ID: Record<string, MitigationDef> = Object.fromEntries(
  MITIGATIONS.map((item) => [item.id, item]),
);

export const CRITERIA_META: {
  id: string;
  name: string;
  kind: "impact" | "status";
  controls: string[];
}[] = [
  { id: "C1", name: "Rights", kind: "impact", controls: ["AIRF-IMP-03"] },
  { id: "C2", name: "Safety", kind: "impact", controls: ["AIRF-IMP-04"] },
  { id: "C3", name: "Benefits and services", kind: "impact", controls: ["AIRF-IMP-03"] },
  { id: "C4", name: "Decision and automation level", kind: "status", controls: ["AIRF-HUM-01"] },
  { id: "C5", name: "Affected groups", kind: "status", controls: ["AIRF-IMP-06", "AIRF-HUM-02"] },
  { id: "C6", name: "Bias testing", kind: "status", controls: ["AIRF-IMP-06"] },
  { id: "C7", name: "Notice", kind: "status", controls: ["AIRF-HUM-02"] },
  { id: "C8", name: "Contest and redress", kind: "status", controls: ["AIRF-HUM-03"] },
  {
    id: "C9",
    name: "Human oversight",
    kind: "status",
    controls: ["AIRF-HUM-01", "AIRF-HUM-06"],
  },
  {
    id: "C10",
    name: "Data and privacy",
    kind: "status",
    controls: ["AIRF-DAT-04", "AIRF-IMP-08", "AIRF-DAT-03"],
  },
  { id: "C11", name: "Accuracy", kind: "status", controls: ["AIRF-TEV-02", "AIRF-TEV-04"] },
  {
    id: "C12",
    name: "Accountability",
    kind: "status",
    controls: ["AIRF-GOV-01", "AIRF-IMP-07", "AIRF-INC-04"],
  },
];

export const RP_META: { id: string; name: string; controls: string[] }[] = [
  { id: "RP1", name: "Impact scope", controls: ["AIRF-IMP-03", "AIRF-IMP-04", "AIRF-IMP-09"] },
  { id: "RP2", name: "Supplier responsibilities", controls: ["AIRF-TPR-01", "AIRF-TPR-04"] },
  { id: "RP3", name: "Data quality and provenance", controls: ["AIRF-DAT-01", "AIRF-DAT-05"] },
  {
    id: "RP4",
    name: "Oversight people and instructions",
    controls: ["AIRF-GOV-06", "AIRF-HUM-05"],
  },
  { id: "RP5", name: "AI-specific security threats", controls: ["AIRF-SDL-01", "AIRF-SDL-04"] },
  {
    id: "RP6",
    name: "Logging and scheduled re-testing",
    controls: ["AIRF-INC-05", "AIRF-TEV-04", "AIRF-MDL-07"],
  },
  {
    id: "RP7",
    name: "Incident notice and concerns channel",
    controls: ["AIRF-INC-01", "AIRF-HUM-03", "AIRF-INC-03"],
  },
  {
    id: "RP8",
    name: "Change and retirement",
    controls: ["AIRF-INC-04", "AIRF-GOV-07", "AIRF-MDL-07"],
  },
];

export const SOURCES: { id: string; name: string; url: string }[] = [
  {
    id: "S1",
    name: "SF&P § 3.5-801 (definitions, High-risk, rights- and safety-impacting)",
    url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gsf&section=3.5-801&enactments=false",
  },
  {
    id: "S2",
    name: "SF&P § 3.5-803 (inventory fields and impact assessment deadlines)",
    url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gsf&section=3.5-803&enactments=false",
  },
  {
    id: "S3",
    name: "SF&P § 3.5-804 (AI policies and procedures)",
    url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gsf&section=3.5-804&enactments=false",
  },
  {
    id: "S4",
    name: "SF&P § 3.5-805 (compliance and regular impact assessments)",
    url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gsf&section=3.5-805&enactments=false",
  },
  {
    id: "P1",
    name: "Responsible AI Policy (Version 1.0, Date Issued 05/23/25)",
    url: "https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy.aspx",
  },
  {
    id: "P2",
    name: "Responsible AI Policy Implementation Guidance",
    url: "https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy-implementation-guidance.aspx",
  },
  {
    id: "P3",
    name: "Data Classification Policy (v1.2, revised 3 Aug 2026), Levels 1–4 and handling rules",
    url: "https://doit.maryland.gov/policies/ci/Pages/data-classification-policy.aspx",
  },
  {
    id: "P4",
    name: "MD-POL-205 Data Protection and Privacy Policy (encryption at rest and in transit for Level 2+; PTA/PIA)",
    url: "https://doit.maryland.gov/policies/ci/Documents/MD-POL-205-01-Data-Protection-and-Privacy-Policy.pdf",
  },
  {
    id: "P5",
    name: "MD-STD-318-SC System and Communication Protection Standard (encryption detail)",
    url: "https://doit.maryland.gov/policies/ci/Documents/MD-STD-318-SC-01-System-and-Communication-Protection-Standard.pdf",
  },
  {
    id: "P6",
    name: "EO 01.01.2024.02 Catalyzing the Responsible and Productive Use of AI",
    url: "https://doit.maryland.gov/policies/ai/Documents/EO%2001.01.2024.02%20Catalyzing%20the%20Responsible%20and%20Productive%20Use%20of%20Artificial%20Intelligence%20in%20Maryland%20State%20Government_Accessible.pdf",
  },
];

export const FIXED = {
  purpose: [
    "This summary is for the agency. It is not an approval and it does not authorize the agency to buy, use, or deploy the AI system. Assign an owner and a target date for each recommended mitigation. The Agency Lead signs the acknowledgment. Keep the full report package in the agency's records. Send DoIT a copy of the signed Executive Summary.",
    "This report also checks 8 recommended practices. Each one cites MD-AIRF controls. MD-AIRF is a draft and is not adopted State policy. Findings from those checks are recommendations.",
    "This report is based only on the agency's answers as submitted. DoIT did not check whether they are accurate. The agency is responsible for making sure its answers are accurate and complete, as the respondent confirmed in Q25.",
  ],
  followupOpener:
    "This section is your action list. For each risk, gap and mitigation in this report, it lists what to gather, who will likely lead the work, the questions to work through and what done looks like.",
  accuracy:
    "I confirm that the agency's answers are accurate and complete, and that the agency will update this assessment if anything changes.",
  acknowledge:
    "I acknowledge the risks and recommended mitigations in this report and accept responsibility for the plans above before this AI system moves forward.",
  leadNote: "If the Agency Lead did not submit the form, the Agency Lead still signs.",
  noIntake: "No intake reference is recorded.",
  noDate:
    "The § 3.5-803(e) deadline depends on the procurement date; DoIT AI Governance will confirm it.",
  appendixNote:
    "These are the agency's answers to the 25 form questions as submitted (Response ID {id}, submitted {when}). They are copied word for word and have not been edited or checked by DoIT. The agency is responsible for the accuracy of its answers. Questions marked recommended practice cite MD-AIRF controls.",
  draftBanner: "Agency draft — not approval. Send DoIT the signed Executive Summary.",
  notDeployed: "Not yet deployed – this assessment precedes deployment.",
};

export const BANNED = [
  "prior to",
  "utilize",
  "utilization",
  "utilizing",
  "statutory high-risk",
  "compliance plan",
  "compliance gaps",
  "required mitigations",
  "complies",
  "is secure",
  "quietly",
  "quiet",
];

export const APPROVAL_BANNED = [
  "Approved with conditions",
  "Not approved",
  "may proceed",
  "go / no-go",
  "go/no-go",
];

export const PROPOSED_RULES: { id: string; text: string }[] = [
  {
    id: "statement-wording",
    text: "All 32 safeguard statement sets, including their status and mitigation mappings, are proposals for review.",
  },
  {
    id: "evidence-check",
    text: TOKEN_EVIDENCE_NOTE,
  },
  {
    id: "evidence-required-split",
    text: "Evidence is required for a Met criterion item and optional for an In place recommended-practice item. A thin optional line still drops the status.",
  },
  {
    id: "retention",
    text: "Retention (item 15d) is a proposed C10 item. Unknown raises a follow-up and names the privacy mitigation (AIRF-IMP-08, AIRF-DAT-04).",
  },
  {
    id: "q18-unknown",
    text: "Q18 includes Unknown. Blank or Unknown uses the no-date sentence and a Q18 follow-up.",
  },
  {
    id: "g4-decides",
    text: "G4 applies when Q10 is decides, unless the agency picked a statement that every output is reviewed before it takes effect. Sample review, review after effect, and no review also set G4.",
  },
  {
    id: "g4-cross-check",
    text: "Proposed cross-check: Q6 acts in other systems together with Q10 info only sets G4 when every output is not reviewed first (scenario 12 pattern).",
  },
  {
    id: "g6",
    text: "G6 is proposed as record matching plus an area where the match can lead to an adverse action.",
  },
  {
    id: "export-gate",
    text: "Proposed: the Word and print export stays blocked until Q25 is confirmed. The on-screen draft still renders.",
  },
  {
    id: "cap-priority",
    text: "When no C4–C12 item is Gap and no RP item is Not yet, mitigations are capped at 3 including Ongoing. Priority is a prohibited use or abuse-risk control, then a C5 path for a group that uses the system or is acted on as individuals, then other partial items by earliest timing.",
  },
  {
    id: "status-conflict",
    text: "A start date while Q17 is Planning or Procuring is a proposed cross-check. Timing then uses Before use.",
  },
  {
    id: "outside-people",
    text: "Q12 answered as no outside people, while Q9 names a group other than State employees, is a proposed cross-check. C7 and C8 become Gap.",
  },
  {
    id: "level-cross-check",
    text: "Q14 data types suggest a minimum level. If that level is above Q13, Section 4 says so. The level itself is not changed.",
  },
  {
    id: "threat-fit",
    text: "Proposed: Q22 shows only the threats that fit the Q6 answers. Prompt injection is limited to generative, chat, or document-retrieval systems. Poisoning is limited to systems that may be trained or fine-tuned on agency data. Unclear threats stay visible, including every threat when capabilities are Unknown or empty. A hidden threat is excluded because of the Q6 answers.",
  },
];
