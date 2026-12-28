import { GoogleGenAI } from "@google/genai";
import { findAllDepartments } from "../department/model.js";
import { PUBLIC_DOCTOR_MATCH, findDoctors } from "../doctor/model.js";
import { logAiChat } from "./model.js";
import { serializeDoc } from "../../utils/helpers.js";

const DISCLAIMER =
  "CareSync AI provides general health information and specialist suggestions only. It is not a diagnosis or prescription and does not replace professional medical advice. For severe or sudden symptoms, seek emergency care immediately.";

const DEPARTMENT_KEYWORDS = {
  Cardiology: [
    "chest pain", "chest tightness", "heart", "palpitation", "palpitations", "blood pressure",
    "hypertension", "cholesterol", "breathless", "shortness of breath", "ecg", "angina", "cardiac",
  ],
  Neurology: [
    "headache", "migraine", "seizure", "fits", "numbness", "tingling", "dizziness", "vertigo",
    "stroke", "memory loss", "tremor", "epilepsy", "brain", "slurred speech", "weakness on one side",
  ],
  Pediatrics: [
    "child", "children", "baby", "infant", "toddler", "kid", "newborn", "vaccination", "vaccine",
    "growth", "pediatric", "my son", "my daughter",
  ],
  Dermatology: [
    "skin", "rash", "acne", "pimple", "eczema", "hair loss", "mole", "itching", "psoriasis",
    "hives", "dermatitis", "fungal", "dandruff", "nail",
  ],
  Orthopedics: [
    "bone", "joint", "knee", "back pain", "lower back", "fracture", "sprain", "shoulder",
    "spine", "arthritis", "sports injury", "hip pain", "ankle", "neck pain", "muscle strain",
  ],
  "General Medicine": [
    "fever", "cough", "cold", "diabetes", "sugar", "weakness", "fatigue", "stomach", "infection",
    "checkup", "flu", "body ache", "vomiting", "diarrhea", "throat", "weight loss", "blood test",
  ],
};

const EMERGENCY_PATTERNS =
  /(crushing chest pain|heart attack|can't breathe|cannot breathe|severe difficulty breathing|face drooping|slurred speech|sudden weakness|unconscious|fainted|seizure now|bleeding heavily|suicidal)/i;

let genaiClient = null;
let genaiKeyUsed = "";
function getGenAI() {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key.trim() === "" || key.includes("your_")) return null;
  if (!genaiClient || genaiKeyUsed !== key) {
    genaiClient = new GoogleGenAI({ apiKey: key });
    genaiKeyUsed = key;
  }
  return genaiClient;
}

function detectDepartmentFromText(text, departments) {
  const lower = String(text || "").toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const [dept, keywords] of Object.entries(DEPARTMENT_KEYWORDS)) {
    let score = 0;
    for (const keyword of keywords) {
      if (lower.includes(keyword)) score += keyword.length > 8 ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = dept;
    }
  }
  if (best) {
    const matchedDept = departments.find((d) => d.name.toLowerCase() === best.toLowerCase());
    return matchedDept || null;
  }
  if (lower.includes("skin") || lower.includes("acne")) {
    return departments.find((d) => d.name === "Dermatology") || null;
  }
  return null;
}

function matchDepartmentByName(name, departments) {
  if (!name) return null;
  const clean = String(name).trim().toLowerCase();
  return (
    departments.find((d) => d.name.toLowerCase() === clean) ||
    departments.find((d) => d.name.toLowerCase().includes(clean) || clean.includes(d.name.toLowerCase())) ||
    null
  );
}

function detectUrgency(text) {
  if (EMERGENCY_PATTERNS.test(text)) return "emergency";
  const lower = String(text).toLowerCase();
  if (/(severe|worsening|sudden|high fever|persistent vomiting|fainting)/.test(lower)) return "urgent";
  if (/(days|weeks|recurring|frequent|chronic)/.test(lower)) return "soon";
  return "routine";
}

function buildFallbackReply({ message, department, urgency }) {
  const deptName = department?.name || "General Medicine";
  let reply = `Thank you for sharing that. Based on the symptoms you described, a consultation with a ${deptName} specialist would be a sensible next step so your history and examination can be reviewed properly.`;
  if (urgency === "emergency") {
    reply = `Some of the symptoms you described may need urgent medical attention. Please contact your local emergency service or go to the nearest emergency department right away. Do not wait for an online appointment.`;
  } else if (urgency === "urgent") {
    reply = `The symptoms you described should be assessed promptly by a ${deptName} specialist. If they become severe or you feel unwell quickly, please seek in-person emergency care.`;
  }
  reply += ` You can review the verified ${deptName} specialists below and choose an in-person or online consultation that fits your schedule.`;
  return reply;
}

async function callGemini({ message, history, departments, systemPrompt }) {
  const ai = getGenAI();
  if (!ai) return null;
  const primaryModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const candidateModels = [...new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-flash-latest"])];
  const contents = [];
  const safeHistory = Array.isArray(history) ? history.slice(-6) : [];
  for (const item of safeHistory) {
    const role = item?.role === "assistant" || item?.role === "model" ? "model" : "user";
    const text = String(item?.content || item?.text || "").slice(0, 1200);
    if (text) contents.push({ role, parts: [{ text }] });
  }
  contents.push({ role: "user", parts: [{ text: String(message).slice(0, 1500) }] });

  const config = {
    temperature: 0.35,
    responseMimeType: "application/json",
    systemInstruction: systemPrompt,
  };

  let response = null;
  let lastError = null;
  for (let i = 0; i < candidateModels.length; i++) {
    try {
      response = await ai.models.generateContent({ model: candidateModels[i], contents, config });
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      const status = error?.status ?? error?.error?.code;
      const notFound = status === 404 || /NOT_FOUND|no longer available/i.test(error?.message || "");
      // Only try another model when the configured model is unavailable for this API key.
      if (!notFound || i === candidateModels.length - 1) break;
      console.warn(`[ai] Model ${candidateModels[i]} unavailable, trying next candidate.`);
    }
  }
  if (lastError) throw lastError;

  const raw = response?.text || "";
  if (!raw) return null;
  const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const jsonText = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed.reply !== "string") return null;
  const matchedDept = matchDepartmentByName(parsed.recommendedDepartment, departments);
  return {
    reply: parsed.reply.slice(0, 2500),
    department: matchedDept,
    urgency: ["routine", "soon", "urgent", "emergency"].includes(parsed.urgency) ? parsed.urgency : "routine",
    suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
      ? parsed.suggestedQuestions.map((q) => String(q).slice(0, 160)).filter(Boolean).slice(0, 4)
      : [],
  };
}

export async function chatWithAssistant(req, res, next) {
  const started = Date.now();
  try {
    const message = String(req.body?.message || "").trim();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    if (!message || message.length < 2) {
      return res.status(400).json({ success: false, message: "Please describe your symptoms or question in a few words." });
    }
    if (message.length > 1500) {
      return res.status(400).json({ success: false, message: "Message is too long. Please keep it under 1500 characters." });
    }

    const departmentDocs = await findAllDepartments();
    const departments = departmentDocs.map(serializeDoc);
    const deptListText = departments.map((d) => d.name).join(", ");
    const systemPrompt = `You are CareSync AI Health Assistant, a careful, empathetic medical triage assistant for a telehealth platform in Bangladesh.
Available departments: ${deptListText}.
Respond ONLY as JSON with this shape:
{"reply": "3-5 calm, plain-language sentences: acknowledge symptoms, ask 1-2 clarifying questions, explain why the department fits, never diagnose or prescribe specific medicines or doses", "recommendedDepartment": "<one exact department name from the list, or null>", "urgency": "routine" | "soon" | "urgent" | "emergency", "suggestedQuestions": ["short follow-up question", "..."]}
Rules:
- Never give a definitive diagnosis or prescribe medication.
- If red-flag symptoms are mentioned (crushing chest pain, difficulty breathing, stroke signs, heavy bleeding, loss of consciousness, suicidal thoughts), set urgency to "emergency" and tell the user to seek emergency care immediately.
- Keep replies concise, non-alarmist, and practical.
- Always recommend consulting a licensed specialist.`;

    let aiResult = null;
    let source = "fallback";
    let fallbackReason = null;

    try {
      aiResult = await callGemini({ message, history, departments, systemPrompt });
      if (aiResult) source = "gemini";
      else fallbackReason = "missing_api_key";
    } catch (error) {
      fallbackReason = error?.status === 429 ? "rate_limited" : "api_error";
      console.warn(`[ai] Gemini unavailable (${fallbackReason}): ${error.message}`);
    }

    let department = aiResult?.department || matchDepartmentByName(aiResult?.recommendedDepartment, departments);
    let urgency = aiResult?.urgency || detectUrgency(message);

    if (urgency === "emergency") {
      aiResult = aiResult || {};
      department = department || detectDepartmentFromText(message, departments);
    }
    if (!department) {
      department = detectDepartmentFromText(message, departments);
    }
    // Last resort: General Medicine department when nothing matched.
    if (!department) {
      department = departments.find((d) => d.name === "General Medicine") || null;
    }

    const reply =
      aiResult?.reply ||
      buildFallbackReply({ message, department, urgency });

    const doctorFilter = { ...PUBLIC_DOCTOR_MATCH };
    if (department) doctorFilter.department = department.name;
    let doctors = await findDoctors({
      filter: doctorFilter,
      sort: { rating: -1, reviewCount: -1 },
      skip: 0,
      limit: 3,
    });
    if (!doctors.length && department) {
      doctors = await findDoctors({
        filter: { ...PUBLIC_DOCTOR_MATCH },
        sort: { rating: -1, reviewCount: -1 },
        skip: 0,
        limit: 3,
      });
    }

    await logAiChat({
      message,
      reply,
      department: department?.name || null,
      urgency,
      source,
      userId: req.user?.id || null,
      durationMs: Date.now() - started,
    });

    res.json({
      success: true,
      reply,
      urgency,
      recommendedDepartment: department
        ? {
            id: department.id || department._id,
            name: department.name,
            slug: department.slug,
            description: department.description,
            icon: department.icon,
            image: department.image,
          }
        : null,
      doctors: doctors.map(serializeDoc),
      suggestedQuestions:
        aiResult?.suggestedQuestions?.length
          ? aiResult.suggestedQuestions
          : [
              "How long have you had these symptoms?",
              "Are the symptoms constant or do they come and go?",
              "Would you prefer an online or in-person consultation?",
            ],
      disclaimer: DISCLAIMER,
      source,
      fallbackReason,
    });
  } catch (error) {
    // Absolute safety net: never surface an unhandled 500 from the AI assistant.
    console.error("[ai] Unexpected failure:", error.message);
    try {
      const departmentDocs = await findAllDepartments();
      const departments = departmentDocs.map(serializeDoc);
      const department =
        detectDepartmentFromText(String(req.body?.message || ""), departments) ||
        departments.find((d) => d.name === "General Medicine") ||
        null;
      let doctors = [];
      if (department) {
        doctors = await findDoctors({
          filter: { ...PUBLIC_DOCTOR_MATCH, department: department.name },
          sort: { rating: -1 },
          skip: 0,
          limit: 3,
        });
      }
      return res.json({
        success: true,
        reply: buildFallbackReply({
          message: String(req.body?.message || ""),
          department,
          urgency: detectUrgency(String(req.body?.message || "")),
        }),
        urgency: detectUrgency(String(req.body?.message || "")),
        recommendedDepartment: department
          ? { id: department.id, name: department.name, slug: department.slug, description: department.description, icon: department.icon, image: department.image }
          : null,
        doctors: doctors.map(serializeDoc),
        suggestedQuestions: [],
        disclaimer: DISCLAIMER,
        source: "fallback",
        fallbackReason: "unexpected_error",
      });
    } catch (fallbackError) {
      return next(error);
    }
  }
}
