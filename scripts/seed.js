import "dotenv/config";
import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { closeDB, connectDB, DB_NAME, getDB } from "../src/config/db.js";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const unsplash = (id, w = 1200, extra = "") =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80${extra}`;

const portrait = (id) => unsplash(id, 600, "&h=600&crop=faces");

const randomUser = (gender, n) => `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (error, key) => {
        if (error) reject(error);
        else resolve(`${salt}:${key.toString("hex")}`);
      }
    );
  });
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function localDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayStr() {
  return localDateStr(new Date());
}

function daysAgoIso(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

const IMAGE_URLS = new Set();
function trackImage(url) {
  if (url) IMAGE_URLS.add(url);
  return url;
}

/* ------------------------------------------------------------------ */
/*  Static seed content                                                */
/* ------------------------------------------------------------------ */

const DEPARTMENTS = [
  {
    name: "Cardiology",
    slug: "cardiology",
    icon: "HeartPulse",
    image: trackImage(unsplash("photo-1576091160399-112ba8d25d1d", 1000)),
    description:
      "Comprehensive heart care — from blood pressure and cholesterol management to interventional cardiology and arrhythmia clinics.",
    order: 1,
  },
  {
    name: "Neurology",
    slug: "neurology",
    icon: "Brain",
    image: trackImage(unsplash("photo-1559757148-5c350d0d3c56", 1000)),
    description:
      "Evaluation and treatment for headaches, stroke recovery, epilepsy, dizziness, and other disorders of the brain and nerves.",
    order: 2,
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    icon: "Baby",
    image: trackImage(unsplash("photo-1516549655169-df83a0774514", 1000)),
    description:
      "Gentle, family-centred care for newborns, children, and adolescents — including growth checks, vaccinations, and childhood illness.",
    order: 3,
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    icon: "Sparkles",
    image: trackImage(unsplash("photo-1571772996211-2f02c9727629", 1000)),
    description:
      "Evidence-based skin, hair, and nail care for acne, eczema, psoriasis, allergies, and long-term skin health.",
    order: 4,
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    icon: "Bone",
    image: trackImage(unsplash("photo-1530026186672-2cd00ffc50fe", 1000)),
    description:
      "Expert care for bones, joints, and muscles — sports injuries, arthritis, spine problems, and joint replacement planning.",
    order: 5,
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    icon: "Stethoscope",
    image: trackImage(unsplash("photo-1587351021759-3e566b6af7cc", 1000)),
    description:
      "Your first stop for everyday health — fever, infections, diabetes, respiratory issues, and preventive health checkups.",
    order: 6,
  },
];

const EXTRA_IMAGES = {
  heroPrimary: trackImage(unsplash("photo-1631217868264-e5b90bb7e133", 1400)),
  heroSecondary: trackImage(unsplash("photo-1579684385127-1ef15d508118", 800)),
  aiCare: trackImage(unsplash("photo-1576091160550-2173dba999ef", 1000)),
  licenseSampleA: trackImage(unsplash("photo-1581056771107-24ca5f033842", 1000)),
  licenseSampleB: trackImage(unsplash("photo-1582719471384-894fbb16e074", 1000)),
  clinicImages: [
    unsplash("photo-1519494026892-80bbd2d6fd0d", 900),
    unsplash("photo-1586773860418-d37222d8fce3", 900),
    unsplash("photo-1538108149393-fbbd81895907", 900),
    unsplash("photo-1504439468489-c8920d796a29", 900),
    unsplash("photo-1551076805-e1869033e561", 900),
    unsplash("photo-1631815589968-fdb09a223b1e", 900),
    unsplash("photo-1629909613654-28e377c37b09", 900),
    unsplash("photo-1512678080530-7760d81faba6", 900),
    unsplash("photo-1579154204601-01588f351e67", 900),
  ].map(trackImage),
};

const USERS = [
  {
    key: "admin",
    name: "Nusrat Amin",
    email: "admin@caresync.com",
    password: "Admin@1234",
    role: "admin",
    image: trackImage(randomUser("women", 65)),
    phone: "+880 1711 000 100",
    bio: "CareSync platform administrator overseeing specialist verification, clinical quality, and patient safety.",
  },
  {
    key: "sarah",
    name: "Dr. Sarah Rahman",
    email: "dr.sarah@caresync.com",
    password: "Doctor@1234",
    role: "operator",
    image: trackImage(portrait("photo-1559839734-2b71ea197ec2")),
    phone: "+880 1711 000 101",
    bio: "Senior interventional cardiologist with 14 years of experience in coronary and preventive heart care.",
  },
  {
    key: "arjun",
    name: "Dr. Arjun Mehta",
    email: "dr.arjun@caresync.com",
    password: "Doctor@1234",
    role: "operator",
    image: trackImage(portrait("photo-1622253692010-333f2da6031d")),
    phone: "+880 1711 000 102",
    bio: "Consultant neurologist focused on stroke medicine, headache disorders, and outpatient neurology.",
  },
  {
    key: "nadia",
    name: "Dr. Nadia Islam",
    email: "dr.nadia@caresync.com",
    password: "Doctor@1234",
    role: "operator",
    image: trackImage(randomUser("women", 44)),
    phone: "+880 1711 000 103",
    bio: "Clinical dermatologist with a special interest in acne, pigmentation, and hair disorders.",
  },
  {
    key: "patient",
    name: "Farzana Akter",
    email: "patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("women", 12)),
    phone: "+880 1811 200 301",
    bio: "CareSync patient managing blood pressure and migraine follow-ups with her specialists.",
  },
  {
    key: "tanjila",
    name: "Tanjila Hasan",
    email: "tanjila.patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("women", 33)),
    phone: "+880 1811 200 302",
    bio: "",
  },
  {
    key: "rakib",
    name: "Rakib Chowdhury",
    email: "rakib.patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("men", 41)),
    phone: "+880 1811 200 303",
    bio: "",
  },
  {
    key: "sakib",
    name: "Sakib Mahmud",
    email: "sakib.patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("men", 52)),
    phone: "+880 1811 200 304",
    bio: "",
  },
  {
    key: "nasrin",
    name: "Nasrin Sultana",
    email: "nasrin.patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("women", 68)),
    phone: "+880 1811 200 305",
    bio: "",
  },
  {
    key: "mahmud",
    name: "Mahmudul Karim",
    email: "mahmud.patient@caresync.com",
    password: "Patient@1234",
    role: "patient",
    image: trackImage(randomUser("men", 75)),
    phone: "+880 1811 200 306",
    bio: "",
  },
];

const SPECIALIST_SEED = [
  {
    key: "sarah",
    loginUser: "sarah",
    name: "Dr. Sarah Rahman",
    email: "dr.sarah@caresync.com",
    image: portrait("photo-1559839734-2b71ea197ec2"),
    department: "Cardiology",
    specialty: "Interventional Cardiology",
    qualifications: ["MBBS", "FCPS (Cardiology)", "FACC"],
    experienceYears: 14,
    consultationFee: 150,
    city: "Dhaka",
    clinicAffiliation: "CareSync Heart Institute, Dhanmondi",
    clinicAddress: "House 12, Road 2, Dhanmondi, Dhaka 1205",
    registrationNumber: "BMDC-A-48219",
    modes: ["In-Person", "Online"],
    conditions: ["Chest pain", "Palpitations", "Coronary artery disease", "Hypertension", "Heart failure"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Sarah Rahman is a senior interventional cardiologist with 14 years of clinical experience. She completed her FCPS in Cardiology at Bangabandhu Sheikh Mujib Medical University and trained in coronary intervention in Singapore. She leads the preventive cardiology clinic at CareSync Heart Institute and has performed over 2,500 cardiac catheterisation procedures.",
  },
  {
    key: "tanvir",
    loginUser: null,
    name: "Dr. Tanvir Ahmed",
    email: "dr.tanvir@caresync.com",
    image: portrait("photo-1537368910025-700350fe46c7"),
    department: "Cardiology",
    specialty: "Echocardiography & Heart Failure",
    qualifications: ["MBBS", "MD (Cardiology)"],
    experienceYears: 10,
    consultationFee: 90,
    city: "Sylhet",
    clinicAffiliation: "City General Hospital, Sylhet",
    clinicAddress: "Zindabazar, Sylhet 3100",
    registrationNumber: "BMDC-A-51903",
    modes: ["In-Person", "Online"],
    conditions: ["Echocardiography", "Heart failure", "Valvular heart disease", "Cholesterol"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Tanvir Ahmed specialises in echocardiography and the long-term management of heart failure. He works closely with patients to optimise medication, monitor fluid balance, and reduce hospital admissions through structured follow-up.",
  },
  {
    key: "arjun",
    loginUser: "arjun",
    name: "Dr. Arjun Mehta",
    email: "dr.arjun@caresync.com",
    image: portrait("photo-1622253692010-333f2da6031d"),
    department: "Neurology",
    specialty: "Clinical Neurology & Stroke Medicine",
    qualifications: ["MBBS", "MD (Neurology)", "FRCP (Glasgow)"],
    experienceYears: 12,
    consultationFee: 110,
    city: "Dhaka",
    clinicAffiliation: "NeuroCare Center, Banani",
    clinicAddress: "Road 11, Block F, Banani, Dhaka 1213",
    registrationNumber: "BMDC-A-50317",
    modes: ["In-Person", "Online"],
    conditions: ["Stroke", "Headache", "Migraine", "Epilepsy", "Dizziness"],
    languages: ["English", "Bangla", "Hindi"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Arjun Mehta is a consultant neurologist with fellowship training in stroke medicine. He runs a rapid-access headache clinic and supports stroke survivors with secondary prevention and rehabilitation planning. He is known for explaining neurological conditions clearly to patients and families.",
  },
  {
    key: "mehedi",
    loginUser: null,
    name: "Dr. Mehedi Hasan",
    email: "dr.mehedi@caresync.com",
    image: portrait("photo-1579684385127-1ef15d508118"),
    department: "Neurology",
    specialty: "Epilepsy & Headache Disorders",
    qualifications: ["MBBS", "FCPS (Neurology)"],
    experienceYears: 8,
    consultationFee: 85,
    city: "Rajshahi",
    clinicAffiliation: "RiverView Medical Center, Rajshahi",
    clinicAddress: "Shaheb Bazar Road, Rajshahi 6000",
    registrationNumber: "BMDC-A-60144",
    modes: ["Online"],
    conditions: ["Migraine", "Epilepsy", "Vertigo", "Memory concerns"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Mehedi Hasan provides online neurology consultations focused on epilepsy titration and chronic migraine care. He believes in structured symptom diaries and shared decision-making to find the simplest effective treatment plan.",
  },
  {
    key: "maliha",
    loginUser: null,
    name: "Dr. Maliha Rahman",
    email: "dr.maliha@caresync.com",
    image: portrait("photo-1594824476967-48c8b964273f"),
    department: "Dermatology",
    specialty: "Clinical & Cosmetic Dermatology",
    qualifications: ["MBBS", "DDV", "MCPS (Dermatology)"],
    experienceYears: 10,
    consultationFee: 75,
    city: "Dhaka",
    clinicAffiliation: "DermaGlow Skin Clinic, Gulshan",
    clinicAddress: "House 45, Road 27, Gulshan 1, Dhaka 1212",
    registrationNumber: "BMDC-A-53277",
    modes: ["In-Person", "Online"],
    conditions: ["Acne", "Eczema", "Psoriasis", "Hair loss", "Skin allergy"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Maliha Rahman treats both medical and cosmetic skin concerns with an evidence-first approach. She completed her dermatology training at Dhaka Medical College and has a particular interest in acne scarring, melasma, and chronic eczema care.",
  },
  {
    key: "sadia",
    loginUser: null,
    name: "Dr. Sadia Afrin",
    email: "dr.sadia@caresync.com",
    image: portrait("photo-1666214280557-f1b5022eb634"),
    department: "Dermatology",
    specialty: "Pediatric Dermatology & Allergy",
    qualifications: ["MBBS", "DDV"],
    experienceYears: 7,
    consultationFee: 60,
    city: "Dhaka",
    clinicAffiliation: "Shishu Skin & Allergy Center, Uttara",
    clinicAddress: "Sector 7, Sonargaon Janapath, Uttara, Dhaka 1230",
    registrationNumber: "BMDC-A-62410",
    modes: ["In-Person"],
    conditions: ["Child eczema", "Birthmarks", "Fungal infections", "Hives"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Sadia Afrin focuses on skin conditions in infants, children, and teenagers. She takes time to identify triggers for childhood eczema and allergies and works with families on gentle, consistent skincare routines.",
  },
  {
    key: "farhana",
    loginUser: null,
    name: "Dr. Farhana Karim",
    email: "dr.farhana@caresync.com",
    image: portrait("photo-1651008376811-b90baee60c1f"),
    department: "Pediatrics",
    specialty: "Neonatology & Pediatric Medicine",
    qualifications: ["MBBS", "FCPS (Pediatrics)"],
    experienceYears: 11,
    consultationFee: 70,
    city: "Dhaka",
    clinicAffiliation: "Shishu Pediatric Clinic, Lalmatia",
    clinicAddress: "Block C, Lalmatia, Dhaka 1207",
    registrationNumber: "BMDC-A-49182",
    modes: ["In-Person", "Online"],
    conditions: ["Newborn care", "Child fever", "Vaccination", "Growth & nutrition"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Farhana Karim is a paediatrician and neonatologist who has cared for newborns and children for over a decade. She supports parents with evidence-based guidance on feeding, growth, vaccination schedules, and common childhood illnesses.",
  },
  {
    key: "rezaul",
    loginUser: null,
    name: "Dr. Rezaul Karim",
    email: "dr.rezaul@caresync.com",
    image: portrait("photo-1612349317150-e413f6a5b16d"),
    department: "Pediatrics",
    specialty: "Pediatric Cardiology",
    qualifications: ["MBBS", "FCPS (Pediatrics)", "MD"],
    experienceYears: 13,
    consultationFee: 80,
    city: "Chattogram",
    clinicAffiliation: "Port City Diagnostic & Child Care, Chattogram",
    clinicAddress: "GEC Circle, Chattogram 4000",
    registrationNumber: "BMDC-A-47765",
    modes: ["In-Person", "Online"],
    conditions: ["Congenital heart disease", "Child murmur", "Chest infection", "Vaccination"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Rezaul Karim combines paediatric training with cardiology expertise to evaluate heart murmurs and congenital heart conditions in children. He also manages recurrent chest infections and coordinates follow-up care with families in Chattogram.",
  },
  {
    key: "imran",
    loginUser: null,
    name: "Dr. Imran Hossain",
    email: "dr.imran@caresync.com",
    image: portrait("photo-1582750433449-648ed127bb54"),
    department: "Orthopedics",
    specialty: "Joint Replacement & Sports Injury",
    qualifications: ["MBBS", "MS (Orthopedic Surgery)"],
    experienceYears: 15,
    consultationFee: 120,
    city: "Chattogram",
    clinicAffiliation: "OrthoPlus Joint & Spine Center, Chattogram",
    clinicAddress: "Nasirabad Road, Chattogram 4210",
    registrationNumber: "BMDC-A-45803",
    modes: ["In-Person", "Online"],
    conditions: ["Knee pain", "Arthritis", "Sports injury", "Fracture"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Imran Hossain is an orthopaedic surgeon specialising in knee and hip replacement as well as sports injuries. He has 15 years of operating experience and emphasises conservative rehabilitation before surgery wherever possible.",
  },
  {
    key: "nusrat",
    loginUser: null,
    name: "Dr. Nusrat Jahan",
    email: "dr.nusrat@caresync.com",
    image: portrait("photo-1631217868264-e5b90bb7e133"),
    department: "Orthopedics",
    specialty: "Spine & Trauma Surgery",
    qualifications: ["MBBS", "MS (Orthopedics)"],
    experienceYears: 9,
    consultationFee: 95,
    city: "Dhaka",
    clinicAffiliation: "OrthoPlus Spine Center, Dhanmondi",
    clinicAddress: "Road 8, Dhanmondi, Dhaka 1205",
    registrationNumber: "BMDC-A-58110",
    modes: ["In-Person"],
    conditions: ["Back pain", "Sciatica", "Disc herniation", "Sprain"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Nusrat Jahan treats degenerative and traumatic spine conditions, from acute back pain and sciatica to complex spinal injuries. She prioritises accurate imaging review and physiotherapy-led recovery plans.",
  },
  {
    key: "ayesha",
    loginUser: null,
    name: "Dr. Ayesha Siddiqua",
    email: "dr.ayesha@caresync.com",
    image: portrait("photo-1576091160550-2173dba999ef"),
    department: "General Medicine",
    specialty: "Internal Medicine & Diabetes Care",
    qualifications: ["MBBS", "MD (Internal Medicine)"],
    experienceYears: 9,
    consultationFee: 35,
    city: "Dhaka",
    clinicAffiliation: "CareSync Community Clinic, Mirpur",
    clinicAddress: "Section 10, Mirpur, Dhaka 1216",
    registrationNumber: "BMDC-A-59634",
    modes: ["In-Person", "Online"],
    conditions: ["Diabetes", "Fever", "Thyroid disorders", "General checkup"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: true,
    status: "approved",
    bio: "Dr. Ayesha Siddiqua provides accessible internal medicine care with a focus on type 2 diabetes, thyroid disease, and preventive checkups. She is known for practical lifestyle plans that patients can sustain long term.",
  },
  {
    key: "kamrul",
    loginUser: null,
    name: "Dr. Kamrul Islam",
    email: "dr.kamrul@caresync.com",
    image: portrait("photo-1576091160399-112ba8d25d1d"),
    department: "General Medicine",
    specialty: "Respiratory & Critical Care",
    qualifications: ["MBBS", "FCPS (Medicine)"],
    experienceYears: 12,
    consultationFee: 50,
    city: "Khulna",
    clinicAffiliation: "Khulna Community Clinic, Sonadanga",
    clinicAddress: "Sonadanga Residential Area, Khulna 9100",
    registrationNumber: "BMDC-A-52660",
    modes: ["In-Person", "Online"],
    conditions: ["Asthma", "COPD", "Pneumonia", "Cough", "Fever"],
    languages: ["English", "Bangla"],
    verified: true,
    featured: false,
    status: "approved",
    bio: "Dr. Kamrul Islam manages asthma, COPD, and acute respiratory infections in adults. He also supervises a four-bed high-dependency unit at Khulna Community Clinic and teaches inhaler technique to every patient.",
  },
  {
    key: "nadia",
    loginUser: "nadia",
    name: "Dr. Nadia Islam",
    email: "dr.nadia@caresync.com",
    image: randomUser("women", 44),
    department: "Dermatology",
    specialty: "Clinical Dermatology",
    qualifications: ["MBBS", "DDV"],
    experienceYears: 6,
    consultationFee: 65,
    city: "Dhaka",
    clinicAffiliation: "DermaGlow Skin Clinic, Gulshan",
    clinicAddress: "House 45, Road 27, Gulshan 1, Dhaka 1212",
    registrationNumber: "BMDC-A-74821",
    modes: ["In-Person", "Online"],
    conditions: ["Acne", "Pigmentation", "Hair fall", "Eczema"],
    languages: ["English", "Bangla"],
    verified: false,
    featured: false,
    status: "pending",
    licenseImage: EXTRA_IMAGES.licenseSampleA,
    bio: "Dr. Nadia Islam is a clinical dermatologist with a special interest in acne, pigmentation, and hair disorders. She is awaiting CareSync verification of her BMDC licence and postgraduate certificate.",
  },
  {
    key: "rubina",
    loginUser: null,
    name: "Dr. Rubina Akter",
    email: "rubina.akter@caresync.com",
    image: randomUser("women", 68),
    department: "Orthopedics",
    specialty: "Hand & Microvascular Surgery",
    qualifications: ["MBBS", "MS (Orthopedics)"],
    experienceYears: 8,
    consultationFee: 90,
    city: "Rajshahi",
    clinicAffiliation: "RiverView Medical Center, Rajshahi",
    clinicAddress: "Shaheb Bazar Road, Rajshahi 6000",
    registrationNumber: "BMDC-A-71205",
    modes: ["In-Person", "Online"],
    conditions: ["Hand injury", "Carpal tunnel", "Tendon repair", "Sports injury"],
    languages: ["English", "Bangla"],
    verified: false,
    featured: false,
    status: "pending",
    licenseImage: EXTRA_IMAGES.licenseSampleB,
    bio: "Dr. Rubina Akter specialises in hand surgery, carpal tunnel release, and tendon repair. She has applied to join CareSync after eight years of orthopaedic practice in Rajshahi.",
  },
];

// Ensure every portrait image is tracked for verification.
SPECIALIST_SEED.forEach((doc) => trackImage(doc.image));
USER_DEPARTMENTS_TRACK();
function USER_DEPARTMENTS_TRACK() {
  USERS.forEach((u) => trackImage(u.image));
}

const REVIEW_COMMENTS = [
  "Explained my reports clearly and never rushed the consultation. The online video quality was excellent.",
  "Very thorough assessment and a practical treatment plan. I finally understand what triggers my symptoms.",
  "Kind, patient, and incredibly knowledgeable. Booking the slot and paying took less than three minutes.",
  "Took the time to answer every question from my family. The digital prescription arrived immediately after the visit.",
  "Best specialist consultation I have had in years. Follow-up instructions were written in plain language.",
  "Professional and reassuring. The clinic staff were punctual and the whole visit ran on schedule.",
  "I appreciated the clear explanation of test results and the realistic lifestyle advice.",
  "Prompt appointment, careful examination, and a prescription I could actually read. Highly recommended.",
];

const EXTRA_PATIENT_KEYS = ["patient", "tanjila", "rakib", "sakib", "nasrin", "mahmud"];

/* ------------------------------------------------------------------ */
/*  Seed routines                                                      */
/* ------------------------------------------------------------------ */

async function seed() {
  await connectDB();
  const db = getDB();
  console.log(`[seed] Connected to database "${DB_NAME}"`);

  const usersCol = db.collection("user");
  const accountsCol = db.collection("account");
  const doctorsCol = db.collection("doctors");
  const departmentsCol = db.collection("departments");
  const slotsCol = db.collection("slots");
  const appointmentsCol = db.collection("appointments");
  const paymentsCol = db.collection("payments");
  const reviewsCol = db.collection("reviews");
  const contactCol = db.collection("contact");
  const bookmarksCol = db.collection("bookmarks");

  try {
    await usersCol.createIndex({ email: 1 }, { unique: true });
  } catch (error) {
    console.log("[seed] User email index already exists or could not be created:", error.message);
  }

  /* ---------------------------- Users ---------------------------- */
  const userByKey = {};
  for (const u of USERS) {
    const email = u.email.toLowerCase();
    const existing = await usersCol.findOne({ email });
    const _id = existing?._id || new ObjectId();
    const now = new Date();
    await usersCol.updateOne(
      { _id },
      {
        $set: {
          name: u.name,
          email,
          emailVerified: true,
          image: u.image,
          role: u.role,
          phone: u.phone || "",
          bio: u.bio || "",
          status: "active",
          updatedAt: now,
        },
        $setOnInsert: {
          _id,
          createdAt: now,
        },
      },
      { upsert: true }
    );
    const passwordHash = await hashPassword(u.password);
    await accountsCol.updateOne(
      { userId: _id, providerId: "credential" },
      {
        $set: {
          userId: _id,
          accountId: String(_id),
          providerId: "credential",
          password: passwordHash,
          updatedAt: now,
        },
        $setOnInsert: { _id: new ObjectId(), createdAt: now },
      },
      { upsert: true }
    );
    userByKey[u.key] = { ...u, _id, email, image: u.image };
  }
  console.log(`[seed] Users & credential accounts ready: ${USERS.length}`);

  /* ------------------------- Departments ------------------------- */
  for (const dept of DEPARTMENTS) {
    const existing = await departmentsCol.findOne({ slug: dept.slug });
    const now = new Date();
    await departmentsCol.updateOne(
      { slug: dept.slug },
      {
        $set: { ...dept, updatedAt: now },
        $setOnInsert: { _id: existing?._id || new ObjectId(), createdAt: now },
      },
      { upsert: true }
    );
  }
  console.log(`[seed] Departments ready: ${DEPARTMENTS.length}`);

  /* --------------------------- Doctors --------------------------- */
  const doctorByKey = {};
  const baseTime = new Date("2024-01-15T10:00:00.000Z").getTime();
  for (let i = 0; i < SPECIALIST_SEED.length; i++) {
    const d = SPECIALIST_SEED[i];
    const loginUser = d.loginUser ? userByKey[d.loginUser] : null;
    const image = trackImage(d.image);
    const existing = await doctorsCol.findOne({ email: d.email.toLowerCase() });
    const _id = existing?._id || new ObjectId();
    const now = new Date();
    const doc = {
      userId: loginUser ? String(loginUser._id) : null,
      name: d.name,
      email: d.email.toLowerCase(),
      image,
      department: d.department,
      specialty: d.specialty,
      qualifications: d.qualifications,
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      bio: d.bio,
      clinicAffiliation: d.clinicAffiliation,
      clinicAddress: d.clinicAddress,
      city: d.city,
      registrationNumber: d.registrationNumber,
      modes: d.modes,
      conditions: d.conditions,
      languages: d.languages,
      rating: 0,
      reviewCount: 0,
      verified: d.verified,
      featured: d.featured,
      status: d.status,
      licenseImage: d.licenseImage || "",
      updatedAt: now,
    };
    await doctorsCol.updateOne(
      { _id },
      {
        $set: doc,
        $setOnInsert: { _id, createdAt: new Date(baseTime + i * 86400000), seeded: true },
      },
      { upsert: true }
    );
    const saved = await doctorsCol.findOne({ _id });
    doctorByKey[d.key] = { ...saved, _id };
  }
  console.log(`[seed] Doctors ready: ${SPECIALIST_SEED.length}`);

  /* --------------------------- Reviews --------------------------- */
  await reviewsCol.deleteMany({ seeded: true });
  const verifiedKeys = SPECIALIST_SEED.filter((d) => d.verified).map((d) => d.key);
  const reviewCountTargets = {
    sarah: 6, arjun: 5, imran: 5, farhana: 5, maliha: 4, ayesha: 4,
    tanvir: 3, mehedi: 3, sadia: 3, rezaul: 3, nusrat: 3, kamrul: 3,
  };
  let reviewIdx = 0;
  for (const key of verifiedKeys) {
    const doctor = doctorByKey[key];
    const target = reviewCountTargets[key] || 3;
    // Primary patient always leaves a review for Sarah and Arjun (completed visits).
    const patientKeys = [...EXTRA_PATIENT_KEYS];
    let offset = (reviewIdx * 2) % patientKeys.length;
    for (let j = 0; j < target; j++) {
      const pKey = patientKeys[(offset + j) % patientKeys.length];
      const patient = userByKey[pKey];
      const rating = j === 0 ? 5 : j % 4 === 3 ? 4 : 5;
      const comment = REVIEW_COMMENTS[(reviewIdx + j * 3) % REVIEW_COMMENTS.length];
      const createdAt = daysAgoIso(10 + j * 9 + (reviewIdx % 7));
      await reviewsCol.updateOne(
        { doctorId: String(doctor._id), patientId: String(patient._id) },
        {
          $set: {
            doctorId: String(doctor._id),
            patientId: String(patient._id),
            patientName: patient.name,
            patientImage: patient.image,
            rating,
            comment,
            seeded: true,
            updatedAt: createdAt,
          },
          $setOnInsert: { _id: new ObjectId(), createdAt },
        },
        { upsert: true }
      );
    }
    reviewIdx++;
  }

  // Make sure the primary patient has reviews on her completed visits.
  for (const key of ["sarah", "arjun"]) {
    const doctor = doctorByKey[key];
    const patient = userByKey.patient;
    const comment =
      key === "sarah"
        ? "Dr. Rahman reviewed my ECG and blood pressure diary carefully and explained every medication change. I felt genuinely listened to."
        : "Dr. Mehta helped me identify my migraine triggers and gave me a clear rescue plan. The follow-up notes were in my dashboard straight away.";
    await reviewsCol.updateOne(
      { doctorId: String(doctor._id), patientId: String(patient._id) },
      {
        $set: {
          doctorId: String(doctor._id),
          patientId: String(patient._id),
          patientName: patient.name,
          patientImage: patient.image,
          rating: 5,
          comment,
          seeded: true,
          updatedAt: daysAgoIso(key === "sarah" ? 18 : 10),
        },
        $setOnInsert: { _id: new ObjectId(), createdAt: daysAgoIso(key === "sarah" ? 18 : 10) },
      },
      { upsert: true }
    );
  }

  // Recompute rating & reviewCount from actual reviews.
  for (const key of Object.keys(doctorByKey)) {
    const doctor = doctorByKey[key];
    const stats = await reviewsCol
      .aggregate([
        { $match: { doctorId: String(doctor._id) } },
        { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
        { $project: { _id: 0, avg: { $round: ["$avg", 1] }, count: 1 } },
      ])
      .toArray();
    const rating = stats[0]?.avg ?? 0;
    const reviewCount = stats[0]?.count ?? 0;
    await doctorsCol.updateOne({ _id: doctor._id }, { $set: { rating, reviewCount } });
    doctor.rating = rating;
    doctor.reviewCount = reviewCount;
  }
  console.log("[seed] Reviews ready and doctor ratings recomputed");

  /* ---------------------------- Slots ---------------------------- */
  await slotsCol.deleteMany({ seeded: true });
  const today = todayStr();
  const genericSlots = [];
  const slotTimes = [
    ["09:00", "09:30"],
    ["10:00", "10:30"],
    ["11:30", "12:00"],
    ["15:00", "15:30"],
    ["16:30", "17:00"],
    ["18:00", "18:30"],
  ];
  for (const key of verifiedKeys) {
    const doctor = doctorByKey[key];
    for (let day = 0; day <= 14; day++) {
      const date = addDays(today, day);
      // Each doctor has clinic days: three out of every four days.
      if ((day + key.length) % 4 === 3) continue;
      const slotsThisDay = day % 3 === 0 ? 3 : 2;
      for (let s = 0; s < slotsThisDay; s++) {
        const [startTime, endTime] = slotTimes[(day * 2 + s * 3 + key.length) % slotTimes.length];
        const mode = doctor.modes[(day + s) % doctor.modes.length];
        const doc = {
          doctorId: String(doctor._id),
          doctorName: doctor.name,
          clinicAffiliation: doctor.clinicAffiliation,
          date,
          startTime,
          endTime,
          consultationFee: doctor.consultationFee,
          mode,
          isBooked: false,
          bookedAppointmentId: null,
          seeded: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        doc._id = new ObjectId();
        await slotsCol.insertOne(doc);
        genericSlots.push(doc);
      }
    }
  }
  console.log(`[seed] Upcoming slots generated: ${genericSlots.length}`);

  /* ------------------------ Helper: slot ------------------------- */
  async function ensureSeedSlot({ doctorKey, date, startTime, endTime, mode, booked = false, fee }) {
    const doctor = doctorByKey[doctorKey];
    const existing = await slotsCol.findOne({
      doctorId: String(doctor._id),
      date,
      startTime,
      seeded: true,
    });
    const slot = {
      doctorId: String(doctor._id),
      doctorName: doctor.name,
      clinicAffiliation: doctor.clinicAffiliation,
      date,
      startTime,
      endTime,
      consultationFee: fee ?? doctor.consultationFee,
      mode,
      isBooked: booked,
      bookedAppointmentId: null,
      seeded: true,
      updatedAt: new Date(),
    };
    if (existing) {
      await slotsCol.updateOne({ _id: existing._id }, { $set: slot });
      return { ...existing, ...slot, _id: existing._id };
    }
    // Avoid overlapping generic seeded slots for the same doctor/day.
    await slotsCol.deleteMany({
      doctorId: String(doctor._id),
      date,
      seeded: true,
      isBooked: { $ne: true },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });
    const result = await slotsCol.insertOne({ ...slot, createdAt: new Date() });
    return { ...slot, _id: result.insertedId };
  }

  /* ------------------------ Appointments ------------------------- */
  async function upsertAppointment(appt) {
    const existing = await appointmentsCol.findOne({ bookingRef: appt.bookingRef });
    const _id = existing?._id || new ObjectId();
    const now = new Date();
    const { createdAt, ...rest } = appt;
    await appointmentsCol.updateOne(
      { _id },
      {
        $set: { ...rest, seeded: true, updatedAt: appt.updatedAt || now },
        $setOnInsert: { _id, createdAt: createdAt || now },
      },
      { upsert: true }
    );
    return appointmentsCol.findOne({ _id });
  }

  async function upsertPaymentForAppointment(booking, overrides = {}) {
    if (!booking) return;
    const paid = booking.paymentStatus === "Paid";
    const metadata = {
      bookingId: String(booking._id),
      bookingRef: booking.bookingRef,
      slotId: booking.slotId,
      doctorId: booking.doctorId,
      doctorName: booking.doctorName,
      clinicAffiliation: booking.clinicAffiliation || "",
      department: booking.department || "General Medicine",
      consultationMode: booking.consultationMode,
      slotDate: booking.slotDate,
      slotTime: booking.slotTime,
      patientId: booking.patientId,
      patientName: booking.patientName,
      patientEmail: booking.patientEmail,
    };
    const { createdAt: overrideCreatedAt, ...restOverrides } = overrides;
    const data = {
      bookingId: String(booking._id),
      bookingRef: booking.bookingRef,
      stripeSessionId: booking.stripeSessionId || `cs_test_seed_${booking.bookingRef.toLowerCase()}`,
      transactionId: paid ? booking.transactionId || `pi_seed_${booking.bookingRef}` : null,
      patientId: booking.patientId,
      patientEmail: booking.patientEmail,
      customerEmail: paid ? booking.patientEmail : null,
      doctorId: booking.doctorId,
      doctorName: booking.doctorName,
      amount: Number(booking.consultationFee),
      amountPaid: paid ? Number(booking.consultationFee) : 0,
      currency: "usd",
      paymentStatus: paid ? "Paid" : booking.status === "Cancelled" ? "Cancelled" : "Unpaid",
      status: paid ? "Paid" : booking.status === "Cancelled" ? "Cancelled" : "Unpaid",
      metadata,
      paymentMethod: paid ? "card" : null,
      paidAt: paid ? booking.paidAt || booking.createdAt : null,
      seeded: true,
      updatedAt: new Date(),
      ...restOverrides,
    };
    await paymentsCol.updateOne(
      { bookingId: String(booking._id) },
      {
        $set: data,
        $setOnInsert: { _id: new ObjectId(), createdAt: overrideCreatedAt || booking.createdAt || new Date() },
      },
      { upsert: true }
    );
  }

  const patient = userByKey.patient;

  async function buildBooking({
    seq,
    patientKey,
    doctorKey,
    dayOffset,
    startTime,
    endTime,
    mode,
    status,
    paid,
    symptoms,
    notes,
    attended = null,
    diagnosis = "",
    consultationNotes = "",
    prescription = null,
    createdAt,
    paidAt,
    txId,
    stripeSessionId = null,
    cancelReason = null,
  }) {
    const doctor = doctorByKey[doctorKey];
    const p = userByKey[patientKey || "patient"];
    const date = addDays(today, dayOffset);
    const booked = ["Confirmed", "In-Progress", "Completed"].includes(status);
    const slot = await ensureSeedSlot({
      doctorKey,
      date,
      startTime,
      endTime,
      mode,
      booked,
      fee: doctor.consultationFee,
    });
    const bookingRef = `CS-SEED-${String(seq).padStart(3, "0")}`;
    const doc = {
      bookingRef,
      patientId: String(p._id),
      patientName: p.name,
      patientEmail: p.email,
      patientPhone: p.phone || "",
      doctorId: String(doctor._id),
      doctorName: doctor.name,
      doctorRegistrationNumber: doctor.registrationNumber,
      department: doctor.department,
      clinicAffiliation: doctor.clinicAffiliation,
      slotId: String(slot._id),
      slotDate: date,
      slotTime: `${startTime}-${endTime}`,
      startTime,
      endTime,
      consultationMode: mode,
      consultationFee: doctor.consultationFee,
      amount: doctor.consultationFee,
      symptoms: symptoms || "",
      notes: notes || "",
      status,
      paymentStatus: paid ? "Paid" : "Unpaid",
      stripeSessionId: stripeSessionId || (status === "Pending" ? null : `cs_test_seed_${bookingRef.toLowerCase()}`),
      transactionId: paid ? txId || `pi_seed_${bookingRef.toLowerCase()}` : null,
      paidAt: paid ? paidAt || new Date() : null,
      attended,
      diagnosis,
      consultationNotes,
      prescription,
      cancelledAt: status === "Cancelled" ? new Date() : null,
      cancelReason: cancelReason || null,
      createdAt: createdAt || new Date(),
    };
    const booking = await upsertAppointment(doc);
    if (booked) {
      await slotsCol.updateOne(
        { _id: slot._id },
        { $set: { isBooked: true, bookedAppointmentId: String(booking._id) } }
      );
    }
    await upsertPaymentForAppointment(booking);
    return booking;
  }

  // Clean up old seeded bookings that are no longer defined? Keep prior seed docs stable.
  let seq = 1;

  const sarahPrescription = {
    medications: [
      { name: "Amlodipine 5 mg", dosage: "1 tablet", frequency: "Once daily, morning", duration: "30 days", instructions: "Take after breakfast. Monitor blood pressure twice weekly." },
      { name: "Coenzyme Q10 100 mg", dosage: "1 capsule", frequency: "Once daily", duration: "30 days", instructions: "Take with food if convenient." },
    ],
    advice: "Reduce added salt, aim for 30 minutes of brisk walking five days a week, and keep a home blood pressure diary.",
    followUpDate: addDays(today, 30),
  };

  const arjunPrescription = {
    medications: [
      { name: "Sumatriptan 50 mg", dosage: "1 tablet", frequency: "At migraine onset, may repeat after 2 hours if needed", duration: "As needed (max 2 tablets/day)", instructions: "Take early in the attack with water. Avoid if you have uncontrolled hypertension." },
      { name: "Propranolol 20 mg", dosage: "1 tablet", frequency: "Twice daily", duration: "30 days", instructions: "Take with meals. Do not stop suddenly." },
    ],
    advice: "Maintain a consistent sleep schedule, stay hydrated, and record migraine days in a headache diary. Limit screen exposure before bedtime.",
    followUpDate: addDays(today, 45),
  };

  // Primary patient — Sarah (Cardiology)
  const apptSarahConfirmed = await buildBooking({
    seq: seq++,
    patientKey: "patient",
    doctorKey: "sarah",
    dayOffset: 2,
    startTime: "10:00",
    endTime: "10:30",
    mode: "In-Person",
    status: "Confirmed",
    paid: true,
    symptoms: "Occasional chest tightness after climbing stairs for the past three weeks. No rest pain.",
    notes: "History of borderline hypertension. No known drug allergies.",
    txId: "pi_seed_sarah_confirmed",
    paidAt: daysAgoIso(1),
    createdAt: daysAgoIso(2),
  });

  const apptSarahPending = await buildBooking({
    seq: seq++,
    patientKey: "patient",
    doctorKey: "sarah",
    dayOffset: 5,
    startTime: "16:00",
    endTime: "16:30",
    mode: "Online",
    status: "Pending",
    paid: false,
    stripeSessionId: null,
    symptoms: "Palpitations at night for one week, especially after tea in the evening.",
    notes: "Would like to discuss whether an ECG or Holter monitor is needed.",
    createdAt: daysAgoIso(0.2),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "patient",
    doctorKey: "sarah",
    dayOffset: -20,
    startTime: "09:00",
    endTime: "09:30",
    mode: "In-Person",
    status: "Completed",
    paid: true,
    symptoms: "Chest discomfort on exertion and home BP readings around 145/92 mmHg.",
    notes: "Fasting lipid profile and ECG available.",
    attended: true,
    diagnosis: "Stage 1 hypertension with exertional chest discomfort; ECG showed normal sinus rhythm.",
    consultationNotes:
      "Reviewed ECG and lipid profile (LDL 138 mg/dL). BP 146/92 mmHg in clinic. No murmur. Started amlodipine 5 mg daily, advised home BP diary and low-salt diet. Explained red-flag symptoms and when to seek emergency care. Review in four weeks with repeat lipid profile.",
    prescription: sarahPrescription,
    txId: "pi_seed_sarah_completed",
    paidAt: daysAgoIso(20),
    createdAt: daysAgoIso(21),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "patient",
    doctorKey: "sarah",
    dayOffset: -45,
    startTime: "11:00",
    endTime: "11:30",
    mode: "Online",
    status: "Cancelled",
    paid: false,
    symptoms: "Routine blood pressure review.",
    cancelReason: "Patient rescheduled due to work travel.",
    createdAt: daysAgoIso(47),
  });

  // Primary patient — Arjun (Neurology)
  await buildBooking({
    seq: seq++,
    patientKey: "patient",
    doctorKey: "arjun",
    dayOffset: -12,
    startTime: "15:00",
    endTime: "15:30",
    mode: "Online",
    status: "Completed",
    paid: true,
    symptoms: "Recurring one-sided headaches with nausea and light sensitivity for two months, about three episodes per month.",
    notes: "No history of head injury. Screen time roughly nine hours a day.",
    attended: true,
    diagnosis: "Migraine without aura.",
    consultationNotes:
      "Detailed headache history obtained. Neurological examination normal. Episodes last 6–10 hours with nausea and photophobia, triggered by poor sleep and skipped meals. Started propranolol 20 mg twice daily for prevention and sumatriptan 50 mg for acute attacks. Reviewed headache diary and trigger avoidance. Return if headache pattern changes or becomes sudden and severe.",
    prescription: arjunPrescription,
    txId: "pi_seed_arjun_completed",
    paidAt: daysAgoIso(12),
    createdAt: daysAgoIso(13),
  });

  // Sarah queue — other patients
  await buildBooking({
    seq: seq++,
    patientKey: "tanjila",
    doctorKey: "sarah",
    dayOffset: 0,
    startTime: "12:00",
    endTime: "12:30",
    mode: "In-Person",
    status: "In-Progress",
    paid: true,
    symptoms: "Follow-up for chest pain and elevated blood pressure readings at home (average 150/95).",
    notes: "Brings home BP log and previous ECG.",
    attended: true,
    diagnosis: "Hypertension follow-up — consultation in progress.",
    consultationNotes: "Patient checked in and vitals recorded. Awaiting review of home BP diary and ECG.",
    txId: "pi_seed_sarah_inprogress",
    paidAt: daysAgoIso(1),
    createdAt: daysAgoIso(2),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "rakib",
    doctorKey: "sarah",
    dayOffset: 1,
    startTime: "13:00",
    endTime: "13:30",
    mode: "In-Person",
    status: "Confirmed",
    paid: true,
    symptoms: "Chest tightness while walking uphill, scheduled review of treadmill stress test.",
    notes: "Stress test report uploaded at reception.",
    txId: "pi_seed_sarah_rakib",
    paidAt: daysAgoIso(0.5),
    createdAt: daysAgoIso(1),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "nasrin",
    doctorKey: "sarah",
    dayOffset: 3,
    startTime: "17:00",
    endTime: "17:30",
    mode: "Online",
    status: "Confirmed",
    paid: true,
    symptoms: "Palpitations with mild breathlessness when lying flat, lasting a few minutes.",
    notes: "No chest pain. Has a smartwatch ECG showing irregular rhythm.",
    txId: "pi_seed_sarah_nasrin",
    paidAt: daysAgoIso(0.3),
    createdAt: daysAgoIso(1),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "sakib",
    doctorKey: "sarah",
    dayOffset: 4,
    startTime: "10:30",
    endTime: "11:00",
    mode: "In-Person",
    status: "Pending",
    paid: false,
    stripeSessionId: null,
    symptoms: "Father has coronary artery disease; wants a preventive heart checkup.",
    createdAt: daysAgoIso(0.05),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "mahmud",
    doctorKey: "sarah",
    dayOffset: -35,
    startTime: "14:00",
    endTime: "14:30",
    mode: "In-Person",
    status: "Completed",
    paid: true,
    symptoms: "Chest tightness on exertion and elevated cholesterol.",
    attended: true,
    diagnosis: "Hyperlipidaemia with stable angina; responding to medical therapy.",
    consultationNotes:
      "Reviewed stress test and lipid profile. Continued statin and antiplatelet therapy, reinforced smoking cessation and cardiac rehabilitation. Advised to return urgently if chest pain occurs at rest.",
    prescription: {
      medications: [
        { name: "Atorvastatin 20 mg", dosage: "1 tablet", frequency: "Once daily at night", duration: "60 days", instructions: "Report muscle aches promptly." },
        { name: "Aspirin 75 mg", dosage: "1 tablet", frequency: "Once daily after lunch", duration: "60 days", instructions: "Take with food." },
      ],
      advice: "Continue cardiac rehabilitation, stop smoking completely, and keep a symptom diary.",
      followUpDate: addDays(today, 25),
    },
    txId: "pi_seed_sarah_mahmud",
    paidAt: daysAgoIso(35),
    createdAt: daysAgoIso(36),
  });

  // Arjun queue — other patients
  await buildBooking({
    seq: seq++,
    patientKey: "rakib",
    doctorKey: "arjun",
    dayOffset: 3,
    startTime: "10:00",
    endTime: "10:30",
    mode: "In-Person",
    status: "Confirmed",
    paid: true,
    symptoms: "Recurring dizziness when standing up quickly over the past month.",
    notes: "Blood pressure and CBC done last week.",
    txId: "pi_seed_arjun_rakib",
    paidAt: daysAgoIso(0.4),
    createdAt: daysAgoIso(1),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "tanjila",
    doctorKey: "arjun",
    dayOffset: 8,
    startTime: "16:30",
    endTime: "17:00",
    mode: "Online",
    status: "Pending",
    paid: false,
    stripeSessionId: null,
    symptoms: "Tingling and numbness in both feet for three weeks, worse at night.",
    notes: "History of vitamin B12 deficiency.",
    createdAt: daysAgoIso(0.1),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "sakib",
    doctorKey: "arjun",
    dayOffset: -25,
    startTime: "11:00",
    endTime: "11:30",
    mode: "In-Person",
    status: "Completed",
    paid: true,
    symptoms: "Brief episodes of right-hand tremor and word-finding difficulty.",
    attended: true,
    diagnosis: "Focal sensory symptoms with normal MRI brain; likely stress-related, monitoring advised.",
    consultationNotes:
      "Full neurological examination normal. MRI brain (reported externally) showed no acute infarct or lesion. Reassured patient, advised sleep hygiene and stress reduction. Safety-netted regarding stroke warning signs. Review in six weeks or sooner if symptoms recur.",
    prescription: {
      medications: [
        { name: "Vitamin B12 1000 mcg", dosage: "1 tablet", frequency: "Once daily", duration: "30 days", instructions: "Take after breakfast." },
      ],
      advice: "Keep a symptom log of any tingling or weakness. Seek emergency care for sudden weakness or speech difficulty.",
      followUpDate: addDays(today, 21),
    },
    txId: "pi_seed_arjun_sakib",
    paidAt: daysAgoIso(25),
    createdAt: daysAgoIso(26),
  });

  await buildBooking({
    seq: seq++,
    patientKey: "nasrin",
    doctorKey: "arjun",
    dayOffset: -3,
    startTime: "17:30",
    endTime: "18:00",
    mode: "Online",
    status: "Cancelled",
    paid: false,
    symptoms: "Frequent tension headaches.",
    cancelReason: "Patient cancelled and chose to reschedule.",
    createdAt: daysAgoIso(5),
  });

  // Historical completed + paid appointments for rich monthly analytics across all verified doctors.
  const historyTargets = {
    sarah: 13, arjun: 10, tanvir: 6, mehedi: 5, maliha: 7, sadia: 4,
    farhana: 7, rezaul: 5, imran: 8, nusrat: 5, ayesha: 7, kamrul: 5,
  };
  const now = new Date();
  for (const key of verifiedKeys) {
    const doctor = doctorByKey[key];
    const target = historyTargets[key] || 4;
    for (let n = 0; n < target; n++) {
      const monthBack = n % 6;
      const year = now.getFullYear();
      const month = now.getMonth() - monthBack;
      let day = 3 + ((n * 5 + key.length * 3) % 22);
      // Keep current-month dates in the past.
      if (monthBack === 0) day = Math.min(day, Math.max(1, now.getDate() - 2));
      if (day < 1) day = 1;
      const dt = new Date(year, month, day, 9 + (n % 7), 0, 0);
      if (dt.getTime() > Date.now()) dt.setTime(Date.now() - 86400000 * 3);
      const dateStr = localDateStr(dt);
      const hh = 9 + (n % 7);
      const startTime = `${String(hh).padStart(2, "0")}:00`;
      const endTime = `${String(hh).padStart(2, "0")}:30`;
      const pKey = EXTRA_PATIENT_KEYS[(n + key.length) % EXTRA_PATIENT_KEYS.length];
      const p = userByKey[pKey];
      const mode = doctor.modes[n % doctor.modes.length];
      const bookingRef = `CS-SEED-H-${key.toUpperCase()}-${String(n + 1).padStart(2, "0")}`;
      const slotId = String(new ObjectId());
      const paidAt = new Date(dt.getTime() + 2 * 60 * 60 * 1000);
      const doc = {
        bookingRef,
        patientId: String(p._id),
        patientName: p.name,
        patientEmail: p.email,
        patientPhone: p.phone || "",
        doctorId: String(doctor._id),
        doctorName: doctor.name,
        doctorRegistrationNumber: doctor.registrationNumber,
        department: doctor.department,
        clinicAffiliation: doctor.clinicAffiliation,
        slotId,
        slotDate: dateStr,
        slotTime: `${startTime}-${endTime}`,
        startTime,
        endTime,
        consultationMode: mode,
        consultationFee: doctor.consultationFee,
        amount: doctor.consultationFee,
        symptoms: ["Persistent symptoms requiring specialist review.", "Routine follow-up consultation.", "New symptoms discussed during online visit."][n % 3],
        notes: "",
        status: "Completed",
        paymentStatus: "Paid",
        stripeSessionId: `cs_test_seed_${bookingRef.toLowerCase()}`,
        transactionId: `pi_seed_${bookingRef.toLowerCase()}`,
        paidAt,
        attended: true,
        diagnosis: `${doctor.specialty} review completed`,
        consultationNotes: `Consultation completed with ${p.name}. Assessment and management plan discussed; follow-up advised as needed.`,
        prescription: null,
        createdAt: new Date(dt.getTime() - 30 * 60 * 1000),
      };
      const booking = await upsertAppointment(doc);
      await upsertPaymentForAppointment(booking, { createdAt: new Date(dt.getTime() - 30 * 60 * 1000) });
    }
  }

  // A few upcoming bookings for other doctors so admin dashboards feel alive.
  let upcomingSeq = 200;
  for (const key of ["tanvir", "maliha", "farhana", "imran", "ayesha", "kamrul"]) {
    const pKey = EXTRA_PATIENT_KEYS[upcomingSeq % EXTRA_PATIENT_KEYS.length];
    await buildBooking({
      seq: upcomingSeq++,
      patientKey: pKey,
      doctorKey: key,
      dayOffset: 2 + (upcomingSeq % 5),
      startTime: "10:30",
      endTime: "11:00",
      mode: doctorByKey[key].modes[0],
      status: "Confirmed",
      paid: true,
      symptoms: "New consultation requested through CareSync.",
      txId: `pi_seed_upcoming_${key}`,
      paidAt: daysAgoIso(0.5),
      createdAt: daysAgoIso(1),
    });
  }

  // Ensure seed appointments stay linked to unpaid payment records after upserts.
  await upsertPaymentForAppointment(apptSarahConfirmed);
  await upsertPaymentForAppointment(apptSarahPending);

  /* -------------------------- Bookmark --------------------------- */
  for (const doctorKey of ["sarah", "farhana"]) {
    await bookmarksCol.updateOne(
      { userId: String(patient._id), doctorId: String(doctorByKey[doctorKey]._id) },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          userId: String(patient._id),
          doctorId: String(doctorByKey[doctorKey]._id),
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );
  }
  await bookmarksCol.updateOne(
    { userId: String(patient._id), doctorId: String(doctorByKey.arjun._id) },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        userId: String(patient._id),
        doctorId: String(doctorByKey.arjun._id),
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  /* ----------------------- Support tickets ----------------------- */
  const tickets = [
    {
      seedKey: "ticket-1",
      name: "Rafiqul Islam",
      email: "rafiqul.islam@mail.com",
      subject: "Unable to download invoice for my cardiology visit",
      message: "I paid for my consultation yesterday but cannot find the PDF invoice download button on my dashboard. Could you guide me?",
      status: "open",
      createdAt: daysAgoIso(1),
    },
    {
      seedKey: "ticket-2",
      name: "Shamima Nasrin",
      email: "shamima.nasrin@mail.com",
      subject: "Rescheduling an online consultation",
      message: "My father has an online neurology appointment tomorrow but we need to move it to next week. What is the process?",
      status: "in_progress",
      createdAt: daysAgoIso(2),
      adminNote: "Contacted patient; awaiting preferred date from specialist.",
    },
    {
      seedKey: "ticket-3",
      name: "Tariq Aziz",
      email: "tariq.aziz@mail.com",
      subject: "Partner clinic address for orthopedics visit",
      message: "Please confirm the exact floor and room number for OrthoPlus Joint & Spine Center in Chattogram.",
      status: "resolved",
      createdAt: daysAgoIso(5),
      adminNote: "Shared directions and reception contact number.",
    },
    {
      seedKey: "ticket-4",
      name: "Mariam Chowdhury",
      email: "mariam.chowdhury@mail.com",
      subject: "Question about pediatric vaccination schedule",
      message: "My daughter is 18 months old and I would like to confirm which vaccinations are due before booking a pediatric visit.",
      status: "open",
      createdAt: daysAgoIso(0.5),
    },
  ];
  for (const t of tickets) {
    await contactCol.updateOne(
      { seedKey: t.seedKey },
      {
        $set: { ...t, updatedAt: t.createdAt, resolvedAt: t.status === "resolved" ? t.createdAt : null },
        $setOnInsert: { _id: new ObjectId() },
      },
      { upsert: true }
    );
  }

  console.log("[seed] Seeded appointments, payments, reviews, bookmarks, and support tickets");

  /* ----------------------- Image URL check ----------------------- */
  const urls = [...IMAGE_URLS];
  console.log(`[seed] Verifying ${urls.length} seeded image URLs...`);
  const failures = [];
  const batchSize = 8;
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const response = await fetch(url, { method: "HEAD", redirect: "follow" });
          const type = response.headers.get("content-type") || "";
          if (response.status !== 200 || !type.startsWith("image/")) {
            failures.push({ url, status: response.status, type });
          }
        } catch (error) {
          failures.push({ url, status: "ERR", type: error.message });
        }
      })
    );
  }
  if (failures.length) {
    console.error("[seed] Image verification failures:");
    failures.forEach((f) => console.error("  -", f.status, f.type, f.url));
    throw new Error(`${failures.length} seeded image URL(s) failed verification.`);
  }
  console.log(`[seed] All ${urls.length} image URLs returned HTTP 200 with image content-type.`);

  console.log("\n[seed] Completed successfully.");
  console.log("  Admin:    admin@caresync.com / Admin@1234");
  console.log("  Doctor 1: dr.sarah@caresync.com / Doctor@1234 (verified)");
  console.log("  Doctor 2: dr.arjun@caresync.com / Doctor@1234 (verified)");
  console.log("  Doctor 3: dr.nadia@caresync.com / Doctor@1234 (pending verification)");
  console.log("  Patient:  patient@caresync.com / Patient@1234");
}

seed()
  .catch((error) => {
    console.error("[seed] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDB();
  });
