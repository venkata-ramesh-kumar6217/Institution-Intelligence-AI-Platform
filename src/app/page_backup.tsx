
"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

type View =
  | "Dashboard"
  | "Students"
  | "Mentors"
  | "Courses"
  | "Fees"
  | "AI Assistant";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Student = {
  student_id: number;
  full_name: string;
  email: string;
  phone: string;
  course_name: string;
  mentor_id: number | null;
  registration_date: string;
  status: string;
};

type Mentor = {
  mentor_id: number;
  full_name: string;
  email: string;
  phone: string;
  specialization: string;
  status: string;
  created_at: string;
};

type Course = {
  course_id: number;
  course_name: string;
  course_code: string;
  description: string;
  duration_months: number;
  course_fee: number;
  status: string;
  created_at: string;
};

type Fee = {
  fee_id: number;
  student_id: number;
  full_name: string;
  email: string;
  phone: string;
  course_name: string;
  total_fee: number | string;
  amount_paid: number | string;
  balance_amount: number | string;
  payment_status: string;
  created_at?: string;
  updated_at?: string;
};

type Payment = {
  payment_id: number;
  fee_id: number;
  student_id: number;
  full_name: string;
  course_name: string;
  amount: number | string;
  payment_method: string | null;
  transaction_reference: string | null;
  payment_date: string;
  remarks: string | null;
};

type FeeSummary = {
  totalStudents: number;
  totalFee: number;
  amountCollected: number;
  outstandingBalance: number;
  paidCount: number;
  pendingCount: number;
  partiallyPaidCount: number;
};

const navigation: { name: View; icon: string }[] = [
  { name: "Dashboard", icon: "⌂" },
  { name: "Students", icon: "♟" },
  { name: "Mentors", icon: "♙" },
  { name: "Courses", icon: "▤" },
  { name: "Fees", icon: "₹" },
];

const managementModules = [
  {
    name: "Students" as View,
    title: "Student Management",
    description: "View and manage student information",
    icon: "♟",
    color: "blue",
  },
  {
    name: "Mentors" as View,
    title: "Mentor Management",
    description: "Explore mentors and specializations",
    icon: "♙",
    color: "purple",
  },
  {
    name: "Courses" as View,
    title: "Course Management",
    description: "Explore courses, duration and fees",
    icon: "▤",
    color: "cyan",
  },
  {
    name: "Fees" as View,
    title: "Fee Management",
    description: "Track payments and outstanding balances",
    icon: "₹",
    color: "orange",
  },
];

const colorStyles: Record<string, string> = {
  blue: "border-blue-400/30 from-blue-600/30 to-blue-950/30 text-blue-300",
  purple: "border-purple-400/30 from-purple-600/30 to-purple-950/30 text-purple-300",
  cyan: "border-cyan-400/30 from-cyan-600/30 to-cyan-950/30 text-cyan-300",
  orange: "border-orange-400/30 from-orange-600/30 to-orange-950/30 text-orange-300",
};

function formatCurrency(value: number | string) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function Status({ value }: { value: string }) {
  const active = value?.toLowerCase() === "active";

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
        active
          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
          : "border-amber-400/20 bg-amber-400/10 text-amber-300"
      }`}
    >
      {value || "Unknown"}
    </span>
  );
}

// Extract the answer from common n8n and Next.js response structures.
function extractChatAnswer(data: any): string {
  if (typeof data === "string") {
    const trimmed = data.trim();

    // Handle a JSON string nested inside a response.
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return extractChatAnswer(JSON.parse(trimmed));
      } catch {
        return data;
      }
    }

    return data;
  }

  if (Array.isArray(data)) {
    for (const item of data) {
      const answer = extractChatAnswer(item);
      if (answer.trim()) return answer;
    }
    return "";
  }

  if (!data || typeof data !== "object") {
    return "";
  }

  // Prioritize the output field returned by Respond to Webhook.
  if (typeof data.output === "string" && data.output.trim()) {
    return data.output;
  }

  // Handle AI model response structures.
  const modelContent = data.choices?.[0]?.message?.content;

  if (typeof modelContent === "string" && modelContent.trim()) {
    return modelContent;
  }

  // Handle other possible response fields.
  const fields = [
    data.answer,
    data.response,
    data.text,
    data.content,
    data.message,
    data.body,
    data.data,
  ];

  for (const field of fields) {
    const answer = extractChatAnswer(field);
    if (answer.trim()) return answer;
  }

  return "";
}

export default function Home() {
  const [view, setView] = useState<View>("Dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState("");

  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [mentorsLoading, setMentorsLoading] = useState(true);
  const [mentorsError, setMentorsError] = useState("");

  const [courses, setCourses] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");

  const [fees, setFees] = useState<Fee[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [feeSummary, setFeeSummary] = useState<FeeSummary | null>(null);
  const [feesLoading, setFeesLoading] = useState(true);
  const [feesError, setFeesError] = useState("");

  // Manual fee-payment recording form
  const [selectedPaymentFeeId, setSelectedPaymentFeeId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => {
    const now = new Date();
    const localOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - localOffset).toISOString().slice(0, 10);
  });
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [paymentError, setPaymentError] = useState("");

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [assistantExpanded, setAssistantExpanded] = useState(false);

  // Voice assistant state
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<any>(null);

  const [sessionId] = useState(() => `web-${Date.now()}`);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadStudents();
    loadMentors();
    loadCourses();
    loadFees();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatLoading]);

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceError("Speech playback is not supported by this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voiceLanguage;
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    const voices = window.speechSynthesis.getVoices();
    const languagePrefix = voiceLanguage.split("-")[0].toLowerCase();
    const matchingVoice = voices.find(
      (voice) => voice.lang.toLowerCase().startsWith(languagePrefix)
    );
    if (matchingVoice) utterance.voice = matchingVoice;

    window.speechSynthesis.speak(utterance);
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  function startListening() {
    setVoiceError("");

    if (typeof window === "undefined") return;

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setVoiceError(
        "Voice input is not supported in this browser. Please use the latest Chrome or Edge."
      );
      return;
    }

    recognitionRef.current?.stop();

    const recognition = new SpeechRecognitionAPI();
    recognitionRef.current = recognition;
    recognition.lang = voiceLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError("");
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setMessage(transcript);
        // Send the recognized speech through the same existing /api/chat flow.
        void sendMessage(undefined, transcript);
      } else {
        setVoiceError("I couldn't recognize that. Please try speaking again.");
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      const errorMessages: Record<string, string> = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in your browser.",
        "no-speech": "No speech was detected. Please try again.",
        "audio-capture": "No microphone was found. Check your microphone connection.",
        network: "Voice recognition network error. Please try again.",
      };
      setVoiceError(
        errorMessages[event.error] || `Voice recognition error: ${event.error}`
      );
    };

    recognition.onend = () => setIsListening(false);

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError("Unable to start the microphone. Please try again.");
    }
  }

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function loadStudents() {
    try {
      setStudentsLoading(true);
      setStudentsError("");

      const response = await fetch("/api/students", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load students.");
      }

      setStudents(data.students || []);
    } catch (err) {
      setStudentsError(
        err instanceof Error ? err.message : "Unable to load students."
      );
    } finally {
      setStudentsLoading(false);
    }
  }

  async function loadMentors() {
    try {
      setMentorsLoading(true);
      setMentorsError("");

      const response = await fetch("/api/mentors", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load mentors.");
      }

      setMentors(data.mentors || []);
    } catch (err) {
      setMentorsError(
        err instanceof Error ? err.message : "Unable to load mentors."
      );
    } finally {
      setMentorsLoading(false);
    }
  }

  async function loadCourses() {
    try {
      setCoursesLoading(true);
      setCoursesError("");

      const response = await fetch("/api/courses", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load courses.");
      }

      setCourses(data.courses || []);
    } catch (err) {
      setCoursesError(
        err instanceof Error ? err.message : "Unable to load courses."
      );
    } finally {
      setCoursesLoading(false);
    }
  }

  async function loadFees() {
    try {
      setFeesLoading(true);
      setFeesError("");

      const response = await fetch("/api/fees", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || "Unable to load fee records.");
      }

      const loadedFees: Fee[] = data.fees || [];
      setFees(loadedFees);
      setPayments(data.payments || []);
      setFeeSummary(data.summary || null);

      // Keep a valid selection after refresh; otherwise let the administrator choose any student.
      setSelectedPaymentFeeId((current) =>
        current && loadedFees.some((fee) => String(fee.fee_id) === current)
          ? current
          : ""
      );
    } catch (err) {
      setFeesError(err instanceof Error ? err.message : "Unable to load fee records.");
    } finally {
      setFeesLoading(false);
    }
  }

  async function submitFeePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPaymentError("");
    setPaymentSuccess("");

    const fee = fees.find((item) => String(item.fee_id) === selectedPaymentFeeId);
    const amount = Number(paymentAmount);

    if (!fee) {
      setPaymentError("Please select a student fee record.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Enter a valid payment amount greater than zero.");
      return;
    }
    if (amount > Number(fee.balance_amount)) {
      setPaymentError(`Payment cannot exceed the remaining balance of ${formatCurrency(fee.balance_amount)}.`);
      return;
    }
    if (!paymentMethod) {
      setPaymentError("Please select the payment method.");
      return;
    }

    setPaymentSaving(true);
    try {
      const response = await fetch("/api/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          feeId: fee.fee_id,
          amount,
          paymentMethod,
          paymentDate,
          transactionReference: paymentReference.trim() || null,
          remarks: paymentRemarks.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || "Unable to record payment.");
      }

      setPaymentSuccess(`${formatCurrency(amount)} payment recorded for ${fee.full_name}.`);
      setPaymentAmount("");
      setPaymentMethod("");
      setPaymentReference("");
      setPaymentRemarks("");
      await loadFees();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Unable to record payment.");
    } finally {
      setPaymentSaving(false);
    }
  }

  function generatePaymentReceipt(payment: Payment) {
    const fee = fees.find((item) => Number(item.fee_id) === Number(payment.fee_id));
    const totalFee = Number(fee?.total_fee ?? 0);
    const paymentTime = new Date(payment.payment_date).getTime();
    const paidThroughThisReceipt = payments
      .filter((item) => Number(item.fee_id) === Number(payment.fee_id))
      .filter((item) => {
        const itemTime = new Date(item.payment_date).getTime();
        return itemTime < paymentTime || (itemTime === paymentTime && Number(item.payment_id) <= Number(payment.payment_id));
      })
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalPaid = paidThroughThisReceipt || Number(payment.amount);
    const balance = Math.max(0, totalFee - totalPaid);
    const receiptNumber = `IIP-${new Date(payment.payment_date).getFullYear() || new Date().getFullYear()}-${String(payment.payment_id).padStart(6, "0")}`;
    const safe = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] as string));
    const dateText = payment.payment_date ? new Date(payment.payment_date).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" }) : "—";
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Fee Receipt ${safe(receiptNumber)}</title><style>
      *{box-sizing:border-box}body{margin:0;padding:36px;background:#f3f5f9;color:#172033;font:14px Arial,sans-serif}.receipt{max-width:760px;margin:0 auto;background:#fff;border:1px solid #dce2ec;padding:42px;box-shadow:0 8px 30px #15213a12}.top{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid #172d52;padding-bottom:22px}.brand{font-size:22px;font-weight:800;color:#17345f}.muted{color:#64748b}.tag{font-size:12px;letter-spacing:2px;color:#147d69;font-weight:bold}.number{text-align:right}.number strong{display:block;margin-top:8px;font-size:16px}.paid{margin:28px 0;padding:20px;background:#effaf5;border:1px solid #c6efdc;border-radius:10px}.paid small{color:#527064}.paid strong{display:block;font-size:30px;color:#08794f;margin-top:6px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:26px 0}.field small{display:block;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.7px;margin-bottom:6px}.field strong{font-size:14px}.line{display:flex;justify-content:space-between;padding:13px 0;border-bottom:1px solid #e7ebf1}.line.total{font-weight:bold;font-size:16px;border:0}.footer{border-top:1px solid #e7ebf1;margin-top:28px;padding-top:18px;color:#64748b;font-size:12px;line-height:1.6}.actions{max-width:760px;margin:16px auto;text-align:right}.actions button{background:#17345f;color:white;border:0;padding:12px 20px;border-radius:8px;cursor:pointer}@media print{body{padding:0;background:white}.receipt{box-shadow:none;border:0;max-width:none}.actions{display:none}}
      </style></head><body><div class="receipt"><div class="top"><div><div class="brand">INSTITUTION INTELLIGENCE AI</div><div class="muted" style="margin-top:7px">Institution Fee Collection</div></div><div class="number"><div class="tag">PAYMENT RECEIPT</div><strong>${safe(receiptNumber)}</strong><div class="muted" style="margin-top:6px">${safe(dateText)}</div></div></div>
      <div class="paid"><small>AMOUNT RECEIVED</small><strong>${safe(formatCurrency(payment.amount))}</strong><small>Payment successfully recorded</small></div>
      <div class="grid"><div class="field"><small>Student Name</small><strong>${safe(payment.full_name)}</strong></div><div class="field"><small>Student ID</small><strong>${safe(payment.student_id)}</strong></div><div class="field"><small>Course</small><strong>${safe(payment.course_name)}</strong></div><div class="field"><small>Payment ID</small><strong>#${safe(payment.payment_id)}</strong></div><div class="field"><small>Payment Method</small><strong>${safe(payment.payment_method)}</strong></div><div class="field"><small>Transaction Reference</small><strong>${safe(payment.transaction_reference)}</strong></div></div>
      <div class="line"><span>Total Course Fee</span><strong>${safe(formatCurrency(totalFee))}</strong></div><div class="line"><span>Total Paid (including this payment)</span><strong>${safe(formatCurrency(totalPaid))}</strong></div><div class="line total"><span>Outstanding Balance</span><strong>${safe(formatCurrency(balance))}</strong></div>
      <div class="footer">Remarks: ${safe(payment.remarks)}<br><br>This is a computer-generated payment receipt for the transaction recorded in the institution fee management system.</div></div><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div><script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`;
    const receiptWindow = window.open("", "_blank", "width=900,height=750");
    if (!receiptWindow) {
      setPaymentError("The receipt window was blocked. Allow pop-ups for this site and try again.");
      return;
    }
    receiptWindow.document.open();
    receiptWindow.document.write(html);
    receiptWindow.document.close();
  }

  function navigateTo(nextView: View) {
    setView(nextView);
    setMobileMenuOpen(false);
    setSearch("");
    setAssistantExpanded(false);
  }

  // Updated chat function: receives and displays the actual API answer.
  async function sendMessage(e?: FormEvent, overrideText?: string) {
    e?.preventDefault();

    const text = (overrideText ?? message).trim();

    if (!text || chatLoading) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: text },
    ]);

    setMessage("");
    setChatLoading(true);
    setChatError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          message: text,
          sessionId,
        }),
        cache: "no-store",
      });

      const responseText = await response.text();

      console.log("Dashboard API status:", response.status);
      console.log("Dashboard raw response:", responseText);

      let data: any;

      try {
        data = JSON.parse(responseText);
      } catch {
        data = responseText;
      }

      if (!response.ok) {
        const errorMessage =
          typeof data === "object" && data !== null
            ? data.error || data.message || "Unable to get an AI response."
            : "Unable to get an AI response.";

        throw new Error(errorMessage);
      }

      const answer = extractChatAnswer(data);

      console.log("Extracted assistant answer:", answer);

      if (!answer.trim()) {
        console.error("Unrecognized API response:", data);

        throw new Error(
          "The API returned a response, but no readable answer was found."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: answer,
        },
      ]);

      // Read the assistant's answer aloud using the selected language.
      speakText(answer);
    } catch (err) {
      console.error("Dashboard chat error:", err);

      setChatError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setChatLoading(false);
    }
  }

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase();

    return students.filter((item) =>
      [item.full_name, item.email, item.course_name, item.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [students, search]);

  const filteredMentors = useMemo(() => {
    const q = search.toLowerCase();

    return mentors.filter((item) =>
      [item.full_name, item.email, item.specialization, item.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [mentors, search]);

  const filteredCourses = useMemo(() => {
    const q = search.toLowerCase();

    return courses.filter((item) =>
      [item.course_name, item.course_code, item.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [courses, search]);

  const filteredFees = useMemo(() => {
    const q = search.toLowerCase();
    return fees.filter((item) =>
      [item.full_name, item.email, item.course_name, item.payment_status, String(item.student_id)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [fees, search]);

  const selectedPaymentFee = fees.find(
    (fee) => String(fee.fee_id) === selectedPaymentFeeId
  );

  const stats = [
    {
      label: "Total Students",
      value: studentsLoading ? "..." : students.length.toString(),
      icon: "♟",
      color: "blue",
      caption: studentsError ? "Data unavailable" : "Live database records",
      destination: "Students" as View,
    },
    {
      label: "Total Mentors",
      value: mentorsLoading ? "..." : mentors.length.toString(),
      icon: "♙",
      color: "purple",
      caption: mentorsError ? "Data unavailable" : "Live database records",
      destination: "Mentors" as View,
    },
    {
      label: "Active Courses",
      value: coursesLoading ? "..." : courses.length.toString(),
      icon: "▤",
      color: "cyan",
      caption: coursesError ? "Data unavailable" : "Active course records",
      destination: "Courses" as View,
    },
    {
      label: "Fee Collection",
      value: feesLoading ? "..." : feesError ? "Error" : formatCurrency(feeSummary?.amountCollected || 0),
      icon: "₹",
      color: "orange",
      caption: feesError ? "Fee data unavailable" : "Live collection records",
      destination: "Fees" as View,
    },
  ];

  const renderChat = (large = false) => (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-xl shadow-lg shadow-blue-900/30">
            ✦
          </div>

          <div>
            <p className="text-sm font-semibold text-white">Institution AI</p>
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Connected through n8n
            </p>
          </div>
        </div>

        {!large && (
          <button
            onClick={() => setAssistantExpanded(true)}
            className="rounded-lg border border-white/10 px-2.5 py-2 text-xs text-slate-300 hover:bg-white/5"
            title="Expand assistant"
          >
            ⤢
          </button>
        )}
      </div>

      <div
        className={`${
          large ? "h-[55vh]" : "h-[360px]"
        } min-h-0 flex-1 space-y-4 overflow-y-auto p-4`}
      >
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-3xl text-blue-300 shadow-xl shadow-blue-900/20">
              ✦
            </div>

            <p className="font-semibold text-white">Your AI workspace</p>

            <p className="mt-2 max-w-xs text-xs leading-5 text-slate-400">
              Ask questions about students, mentors, courses and your institution.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {[
                "Show all students",
                "List active courses",
                "Show mentors",
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => setMessage(prompt)}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300 transition hover:border-blue-400/40 hover:bg-blue-500/10"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 ${
                msg.role === "user"
                  ? "rounded-br-sm bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                  : "rounded-bl-sm border border-white/10 bg-[#17243b] text-slate-200"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {chatLoading && (
          <div className="flex items-center gap-2 text-xs text-blue-300">
            <span className="animate-pulse">✦</span>
            AI is processing your request...
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {chatError && (
        <p className="mx-4 mb-2 rounded-lg border border-red-400/20 bg-red-500/10 p-3 text-xs text-red-300">
          {chatError}
        </p>
      )}

      <form onSubmit={sendMessage} className="border-t border-white/10 p-3">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#080e20] p-2 transition focus-within:border-blue-400/50">
          <select
            aria-label="Voice language"
            value={voiceLanguage}
            onChange={(e) => setVoiceLanguage(e.target.value)}
            className="max-w-[112px] rounded-lg border border-white/10 bg-[#111c32] px-2 py-2 text-xs text-slate-200 outline-none"
          >
            <option value="en-IN">English</option>
            <option value="te-IN">తెలుగు</option>
            <option value="hi-IN">हिन्दी</option>
          </select>

          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            disabled={chatLoading}
            aria-label={isListening ? "Stop listening" : "Start voice input"}
            title={isListening ? "Stop listening" : "Speak to Institution AI"}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-lg transition disabled:opacity-40 ${
              isListening
                ? "animate-pulse border-red-400/40 bg-red-500/20 text-red-300"
                : "border-cyan-400/20 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
            }`}
          >
            {isListening ? "■" : "🎙"}
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              aria-label="Stop spoken response"
              title="Stop speaking"
              className="h-10 shrink-0 rounded-lg border border-amber-400/20 bg-amber-500/10 px-3 text-xs text-amber-200 hover:bg-amber-500/20"
            >
              Stop voice
            </button>
          )}

          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask anything about your institution..."
            disabled={chatLoading}
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500"
          />

          <button
            type="submit"
            disabled={chatLoading || !message.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 text-lg text-white transition hover:brightness-110 disabled:opacity-40"
          >
            ➤
          </button>
        </div>

        {voiceError && (
          <p className="mt-2 rounded-lg border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {voiceError}
          </p>
        )}

        <p className="mt-2 text-center text-[10px] text-slate-500">
          Voice: English · తెలుగు · हिन्दी | AI-generated responses may need verification.
        </p>
      </form>
    </div>
  );

  const renderTableMessage = (
    loading: boolean,
    error: string,
    count: number
  ) => {
    if (loading) {
      return (
        <div className="p-12 text-center text-sm text-slate-400">
          Loading live records...
        </div>
      );
    }

    if (error) {
      return (
        <div className="m-4 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      );
    }

    if (count === 0) {
      return (
        <div className="p-12 text-center text-sm text-slate-400">
          No records found.
        </div>
      );
    }

    return null;
  };

  return (
    <main className="iip-3d-shell min-h-screen bg-[#050a18] text-white">
      <style jsx global>{`
        .iip-3d-shell {
          position: relative; isolation: isolate;
          background: radial-gradient(ellipse at 12% 8%, rgba(14,165,233,.13), transparent 34%), radial-gradient(ellipse at 88% 12%, rgba(139,92,246,.14), transparent 32%), radial-gradient(ellipse at 50% 100%, rgba(6,182,212,.07), transparent 42%), #050a18;
        }
        .iip-3d-shell::before {
          content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: .16;
          background-image: linear-gradient(rgba(125,211,252,.11) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,.11) 1px, transparent 1px);
          background-size: 44px 44px; mask-image: linear-gradient(to bottom, black, transparent 82%);
        }
        .iip-3d-shell [class*="rounded-2xl"][class*="border"] {
          position: relative; transform-style: preserve-3d; backdrop-filter: blur(18px);
          box-shadow: 0 18px 45px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.07);
          transition: transform .28s cubic-bezier(.2,.8,.2,1), box-shadow .28s ease, border-color .28s ease;
        }
        .iip-3d-shell [class*="rounded-2xl"][class*="border"]:hover {
          transform: perspective(1100px) translateY(-3px) rotateX(1deg); border-color: rgba(103,232,249,.25);
          box-shadow: 0 25px 55px rgba(0,0,0,.34), 0 0 28px rgba(34,211,238,.07), inset 0 1px 0 rgba(255,255,255,.1);
        }
        .iip-3d-shell button[class*="rounded-2xl"] { transform-style: preserve-3d; will-change: transform; }
        .iip-3d-shell button[class*="rounded-2xl"]:hover { transform: perspective(900px) translateY(-5px) rotateX(2deg) rotateY(-1deg); }
        .iip-3d-shell input, .iip-3d-shell select, .iip-3d-shell textarea { backdrop-filter: blur(12px); transition: border-color .2s ease, box-shadow .2s ease, background .2s ease; }
        .iip-3d-shell input:focus, .iip-3d-shell select:focus, .iip-3d-shell textarea:focus { box-shadow: 0 0 0 3px rgba(34,211,238,.09), 0 0 22px rgba(34,211,238,.08); }
        .iip-3d-shell table tbody tr { transition: background .2s ease, transform .2s ease; }
        .iip-3d-shell table tbody tr:hover { background: rgba(56,189,248,.055); }
        .iip-3d-shell header, .iip-3d-shell aside { box-shadow: 0 14px 40px rgba(0,0,0,.18); }
        @media (prefers-reduced-motion: reduce) { .iip-3d-shell *, .iip-3d-shell *::before, .iip-3d-shell *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; } }
      `}</style>
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-blue-600/10 blur-[140px]" />
        <div className="absolute right-0 top-0 h-[500px] w-[500px] rounded-full bg-violet-600/10 blur-[150px]" />
        <div className="absolute bottom-0 left-1/3 h-[300px] w-[500px] rounded-full bg-cyan-600/5 blur-[140px]" />
      </div>

      <div className="relative flex min-h-screen">
        {mobileMenuOpen && (
          <button
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-black/70 md:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-blue-300/10 bg-[#080f24]/95 backdrop-blur-2xl transition-all duration-300 md:sticky md:top-0 md:h-screen ${
            mobileMenuOpen
              ? "translate-x-0"
              : "-translate-x-full md:translate-x-0"
          } ${sidebarCollapsed ? "w-[88px]" : "w-[260px]"}`}
        >
          <div className="flex h-[88px] items-center gap-3 border-b border-white/[0.07] px-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/30 bg-gradient-to-br from-blue-500/30 to-violet-600/30 text-2xl text-cyan-200 shadow-lg shadow-blue-900/30">
              ✧
            </div>

            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="whitespace-nowrap text-sm font-bold tracking-wide">
                  INSTITUTION <span className="text-cyan-300">AI</span>
                </h1>
                <p className="mt-1 text-[10px] tracking-[0.18em] text-slate-500">
                  INTELLIGENCE PLATFORM
                </p>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-6">
            {!sidebarCollapsed && (
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
                WORKSPACE
              </p>
            )}

            <nav className="space-y-1.5">
              {navigation.map((item) => {
                const active = view === item.name;

                return (
                  <button
                    key={item.name}
                    onClick={() => navigateTo(item.name)}
                    title={sidebarCollapsed ? item.name : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-all duration-200 ${
                      active
                        ? "border border-blue-400/30 bg-gradient-to-r from-blue-600/40 to-violet-600/20 text-white shadow-lg shadow-blue-950/30"
                        : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xl ${
                        active
                          ? "bg-blue-500/30 text-cyan-200"
                          : "text-slate-400 group-hover:text-cyan-200"
                      }`}
                    >
                      {item.icon}
                    </span>

                    {!sidebarCollapsed && (
                      <>
                        <span className="flex-1 text-sm font-medium">
                          {item.name}
                        </span>
                        {active && (
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#67e8f9]" />
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="my-6 border-t border-white/[0.07]" />

            {!sidebarCollapsed && (
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
                MANAGEMENT MODULES
              </p>
            )}

            <div className="space-y-1">
              {managementModules.map((module) => (
                <button
                  key={module.name}
                  onClick={() => navigateTo(module.name)}
                  title={sidebarCollapsed ? module.title : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    view === module.name
                      ? "bg-white/[0.07] text-white"
                      : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${colorStyles[module.color]} text-lg`}
                  >
                    {module.icon}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="text-xs">{module.title}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="my-6 border-t border-white/[0.07]" />

            {!sidebarCollapsed && (
              <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
                INTELLIGENCE
              </p>
            )}

            <button
              onClick={() => navigateTo("AI Assistant")}
              title={sidebarCollapsed ? "AI Assistant" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                view === "AI Assistant"
                  ? "bg-gradient-to-r from-violet-600/30 to-blue-600/20 text-white"
                  : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-xl text-violet-300">
                ✦
              </span>

              {!sidebarCollapsed && (
                <>
                  <span className="flex-1 text-sm font-medium">
                    AI Assistant
                  </span>
                  <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[9px] text-emerald-300">
                    ONLINE
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="border-t border-white/[0.07] p-3">
            <div
              className={`flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 ${
                sidebarCollapsed ? "justify-center" : ""
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 font-bold">
                A
              </div>

              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold">Administrator</p>
                  <p className="mt-1 truncate text-[10px] text-slate-500">
                    Institution Workspace
                  </p>
                </div>
              )}

              {!sidebarCollapsed && (
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              )}
            </div>

            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="mt-3 hidden w-full rounded-lg border border-white/10 py-2 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white md:block"
            >
              {sidebarCollapsed ? "⇥" : "⇤  Collapse sidebar"}
            </button>
          </div>
        </aside>

        {/* Main workspace */}
        <section className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-[76px] items-center gap-3 border-b border-white/[0.07] bg-[#080e20]/85 px-4 backdrop-blur-2xl md:px-7">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-white/10 px-3 py-2 text-slate-300 md:hidden"
            >
              ☰
            </button>

            <div className="relative min-w-0 flex-1 md:max-w-xl">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-500">
                ⌕
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search records in the current module..."
                className="w-full rounded-xl border border-white/10 bg-white/[0.035] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-400/40 focus:bg-white/[0.06]"
              />
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-4">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-medium text-slate-200">
                  Institution Workspace
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  Administrator
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-blue-300/30 bg-gradient-to-br from-blue-500 to-violet-600 text-sm font-bold">
                A
              </div>
            </div>
          </header>

          <div className="flex-1 p-4 md:p-7">
            {/* Dashboard */}
            {view === "Dashboard" && (
              <>
                <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.22em] text-cyan-300">
                      INSTITUTION COMMAND CENTER
                    </p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
                      Welcome back, Administrator <span className="text-2xl">✦</span>
                    </h2>
                    <p className="mt-2 text-sm text-slate-400">
                      Your institution at a glance. Everything connected in one workspace.
                    </p>
                  </div>

                  <div className="rounded-xl border border-blue-400/20 bg-gradient-to-r from-blue-500/10 to-violet-500/10 px-4 py-3">
                    <p className="text-xs font-semibold text-blue-200">
                      ✧ AI-POWERED WORKSPACE
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      Institution intelligence at your fingertips
                    </p>
                  </div>
                </div>

                {/* KPI cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                  {stats.map((stat) => (
                    <button
                      key={stat.label}
                      onClick={() => navigateTo(stat.destination)}
                      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 text-left shadow-xl transition duration-300 hover:-translate-y-1 hover:shadow-2xl ${colorStyles[stat.color]}`}
                    >
                      <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/[0.06] blur-2xl transition group-hover:bg-white/10" />
                      <div className="relative flex items-start justify-between">
                        <div>
                          <p className="text-xs font-medium text-slate-300">
                            {stat.label}
                          </p>
                          <p className="mt-5 text-4xl font-bold tracking-tight text-white">
                            {stat.value}
                          </p>
                        </div>
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] text-2xl">
                          {stat.icon}
                        </div>
                      </div>
                      <div className="relative mt-4 flex items-center justify-between gap-2">
                        <p className="text-[10px] text-slate-400">
                          {stat.caption}
                        </p>
                        <span className="text-xs font-semibold text-white/80 transition group-hover:translate-x-1">
                          View details →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Dashboard content and assistant */}
                <div className="mt-6 grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
                  <div className="min-w-0 space-y-5">
                    <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5 shadow-xl shadow-black/10">
                      <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-white">
                            ▦ Management Modules
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Your institution operations, organized in one place.
                          </p>
                        </div>
                        <span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-400">
                          4 MODULES
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {managementModules.map((module) => (
                          <button
                            key={module.name}
                            onClick={() => navigateTo(module.name)}
                            className={`group flex items-center gap-4 rounded-xl border bg-gradient-to-br p-4 text-left transition duration-300 hover:-translate-y-0.5 hover:brightness-125 ${colorStyles[module.color]}`}
                          >
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/10 text-2xl">
                              {module.icon}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-semibold text-white">
                                {module.title}
                              </h4>
                              <p className="mt-1 text-[10px] leading-4 text-slate-400">
                                {module.description}
                              </p>
                              <p className="mt-3 text-[10px] font-semibold text-white/80">
                                Open module →
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* Live overview */}
                    <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-semibold">Institution Overview</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Current records retrieved from your database.
                          </p>
                        </div>
                        <span className="flex items-center gap-2 text-[10px] text-emerald-300">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          Live API data
                        </span>
                      </div>

                      <div className="space-y-4">
                        {[
                          {
                            label: "Students",
                            value: students.length,
                            loading: studentsLoading,
                            error: studentsError,
                            color: "bg-blue-400",
                            action: "Students" as View,
                          },
                          {
                            label: "Mentors",
                            value: mentors.length,
                            loading: mentorsLoading,
                            error: mentorsError,
                            color: "bg-violet-400",
                            action: "Mentors" as View,
                          },
                          {
                            label: "Active Courses",
                            value: courses.length,
                            loading: coursesLoading,
                            error: coursesError,
                            color: "bg-cyan-400",
                            action: "Courses" as View,
                          },
                        ].map((item) => {
                          const max = Math.max(
                            students.length,
                            mentors.length,
                            courses.length,
                            1
                          );

                          return (
                            <button
                              key={item.label}
                              onClick={() => navigateTo(item.action)}
                              className="w-full text-left"
                            >
                              <div className="mb-2 flex items-center justify-between text-xs">
                                <span className="text-slate-300">
                                  {item.label}
                                </span>
                                <span className="text-slate-400">
                                  {item.loading
                                    ? "Loading..."
                                    : item.error
                                      ? "Unavailable"
                                      : item.value}
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                                <div
                                  className={`h-full rounded-full ${item.color} transition-all duration-700`}
                                  style={{
                                    width: `${
                                      item.error || item.loading
                                        ? 0
                                        : (item.value / max) * 100
                                    }%`,
                                  }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-4 text-[10px] text-slate-500">
                        Bars compare current record counts; they do not represent historical growth.
                      </p>
                    </section>

                    {/* Quick actions */}
                    <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5">
                      <h3 className="font-semibold">✦ Quick Access</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Jump directly to a workspace.
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                          { label: "Students", icon: "♟", action: "Students" as View },
                          { label: "Mentors", icon: "♙", action: "Mentors" as View },
                          { label: "Courses", icon: "▤", action: "Courses" as View },
                          { label: "Ask AI", icon: "✦", action: "AI Assistant" as View },
                        ].map((item) => (
                          <button
                            key={item.label}
                            onClick={() => navigateTo(item.action)}
                            className="rounded-xl border border-white/10 bg-white/[0.025] p-4 text-center transition hover:border-blue-400/30 hover:bg-blue-500/10"
                          >
                            <span className="text-2xl text-cyan-200">
                              {item.icon}
                            </span>
                            <p className="mt-2 text-xs font-medium">
                              {item.label}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* Persistent AI assistant */}
                  <section className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-blue-400/20 bg-[#0c152b]/95 shadow-xl shadow-blue-950/20">
                    {renderChat()}
                  </section>
                </div>
              </>
            )}

            {/* Students */}
            {view === "Students" && (
              <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5 md:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <button
                      onClick={() => navigateTo("Dashboard")}
                      className="mb-3 text-xs text-blue-300 hover:text-white"
                    >
                      ← Back to dashboard
                    </button>
                    <h2 className="text-2xl font-bold">♟ Student Management</h2>
                    <p className="mt-2 text-sm text-slate-400">
                      Student records from your institution database.
                    </p>
                  </div>
                  <button
                    onClick={loadStudents}
                    disabled={studentsLoading}
                    className="rounded-xl border border-blue-400/30 bg-blue-500/10 px-4 py-2.5 text-xs font-semibold text-blue-200 hover:bg-blue-500/20 disabled:opacity-50"
                  >
                    {studentsLoading ? "Loading..." : "↻ Refresh"}
                  </button>
                </div>

                <div className="mb-5 flex flex-wrap gap-3">
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="text-[10px] text-slate-500">TOTAL STUDENTS</p>
                    <p className="mt-1 text-2xl font-bold">
                      {studentsLoading ? "..." : students.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="text-[10px] text-slate-500">ACTIVE STUDENTS</p>
                    <p className="mt-1 text-2xl font-bold text-emerald-300">
                      {students.filter(
                        (s) => s.status?.toLowerCase() === "active"
                      ).length}
                    </p>
                  </div>
                </div>

                {renderTableMessage(
                  studentsLoading,
                  studentsError,
                  filteredStudents.length
                )}

                {!studentsLoading &&
                  !studentsError &&
                  filteredStudents.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-white/10">
                      <table className="w-full min-w-[850px] text-left text-sm">
                        <thead className="bg-[#080f20] text-xs text-slate-400">
                          <tr>
                            {[
                              "ID",
                              "Student",
                              "Email",
                              "Phone",
                              "Course",
                              "Mentor ID",
                              "Status",
                            ].map((x) => (
                              <th key={x} className="p-4 font-medium">
                                {x}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.map((student) => (
                            <tr
                              key={student.student_id}
                              className="border-t border-white/[0.06] transition hover:bg-white/[0.03]"
                            >
                              <td className="p-4 text-slate-400">
                                #{student.student_id}
                              </td>
                              <td className="p-4 font-medium">
                                {student.full_name}
                              </td>
                              <td className="p-4 text-slate-400">
                                {student.email}
                              </td>
                              <td className="p-4 text-slate-300">
                                {student.phone}
                              </td>
                              <td className="p-4">{student.course_name}</td>
                              <td className="p-4">
                                {student.mentor_id ?? "—"}
                              </td>
                              <td className="p-4">
                                <Status value={student.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </section>
            )}

            {/* Mentors */}
            {view === "Mentors" && (
              <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5 md:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <button
                      onClick={() => navigateTo("Dashboard")}
                      className="mb-3 text-xs text-blue-300 hover:text-white"
                    >
                      ← Back to dashboard
                    </button>
                    <h2 className="text-2xl font-bold">♙ Mentor Management</h2>
                    <p className="mt-2 text-sm text-slate-400">
                      Mentors and their specializations.
                    </p>
                  </div>
                  <button
                    onClick={loadMentors}
                    disabled={mentorsLoading}
                    className="rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 disabled:opacity-50"
                  >
                    {mentorsLoading ? "Loading..." : "↻ Refresh"}
                  </button>
                </div>

                <div className="mb-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[10px] text-slate-500">TOTAL MENTORS</p>
                  <p className="mt-1 text-2xl font-bold">
                    {mentorsLoading ? "..." : mentors.length}
                  </p>
                </div>

                {renderTableMessage(
                  mentorsLoading,
                  mentorsError,
                  filteredMentors.length
                )}

                {!mentorsLoading &&
                  !mentorsError &&
                  filteredMentors.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {filteredMentors.map((mentor) => (
                        <div
                          key={mentor.mentor_id}
                          className="rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/10 to-transparent p-5 transition hover:border-violet-400/30"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-xl text-violet-200">
                              ♙
                            </div>
                            <Status value={mentor.status} />
                          </div>
                          <h3 className="mt-4 font-semibold">
                            {mentor.full_name}
                          </h3>
                          <p className="mt-1 text-xs text-violet-300">
                            {mentor.specialization}
                          </p>
                          <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs text-slate-400">
                            <p>{mentor.email}</p>
                            <p>{mentor.phone}</p>
                            <p>Mentor ID: #{mentor.mentor_id}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </section>
            )}

            {/* Courses */}
            {view === "Courses" && (
              <section className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5 md:p-7">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <button
                      onClick={() => navigateTo("Dashboard")}
                      className="mb-3 text-xs text-blue-300 hover:text-white"
                    >
                      ← Back to dashboard
                    </button>
                    <h2 className="text-2xl font-bold">▤ Course Management</h2>
                    <p className="mt-2 text-sm text-slate-400">
                      Explore active courses, durations and fees.
                    </p>
                  </div>
                  <button
                    onClick={loadCourses}
                    disabled={coursesLoading}
                    className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    {coursesLoading ? "Loading..." : "↻ Refresh"}
                  </button>
                </div>

                <div className="mb-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[10px] text-slate-500">ACTIVE COURSES</p>
                  <p className="mt-1 text-2xl font-bold">
                    {coursesLoading ? "..." : courses.length}
                  </p>
                </div>

                {renderTableMessage(
                  coursesLoading,
                  coursesError,
                  filteredCourses.length
                )}

                {!coursesLoading &&
                  !coursesError &&
                  filteredCourses.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {filteredCourses.map((course) => (
                        <div
                          key={course.course_id}
                          className="rounded-xl border border-cyan-400/20 bg-gradient-to-br from-cyan-500/10 to-transparent p-5 transition hover:border-cyan-300/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-xl text-cyan-200">
                              ▤
                            </div>
                            <Status value={course.status} />
                          </div>
                          <p className="mt-4 text-[10px] font-semibold tracking-wider text-cyan-300">
                            {course.course_code}
                          </p>
                          <h3 className="mt-2 text-lg font-semibold">
                            {course.course_name}
                          </h3>
                          <p className="mt-2 min-h-10 text-xs leading-5 text-slate-400">
                            {course.description ||
                              "Course description not available."}
                          </p>
                          <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4">
                            <div>
                              <p className="text-[10px] text-slate-500">
                                DURATION
                              </p>
                              <p className="mt-1 text-sm font-medium">
                                {course.duration_months} months
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] text-slate-500">
                                COURSE FEE
                              </p>
                              <p className="mt-1 text-lg font-bold text-cyan-200">
                                {formatCurrency(course.course_fee)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </section>
            )}

            {/* Fees */}
            {view === "Fees" && (
              <section className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <button onClick={() => navigateTo("Dashboard")} className="mb-3 text-xs text-blue-300 hover:text-white">
                      ← Back to dashboard
                    </button>
                    <h2 className="text-2xl font-bold">₹ Fee Management</h2>
                    <p className="mt-2 text-sm text-slate-400">Live student fee records, collections, outstanding balances and payment history.</p>
                  </div>
                  <button onClick={loadFees} disabled={feesLoading} className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-4 py-2.5 text-sm text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50">
                    {feesLoading ? "Refreshing..." : "↻ Refresh fees"}
                  </button>
                </div>

                {feesError && (
                  <div className="rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-300">
                    {feesError} <button onClick={loadFees} className="ml-2 underline">Try again</button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: "Total Assigned Fees", value: formatCurrency(feeSummary?.totalFee || 0), note: "Total fee amount", style: "border-blue-400/20 bg-blue-500/10", color: "text-blue-200", icon: "₹" },
                    { label: "Amount Collected", value: formatCurrency(feeSummary?.amountCollected || 0), note: "Payments received", style: "border-emerald-400/20 bg-emerald-500/10", color: "text-emerald-200", icon: "✓" },
                    { label: "Outstanding Balance", value: formatCurrency(feeSummary?.outstandingBalance || 0), note: "Amount remaining", style: "border-amber-400/20 bg-amber-500/10", color: "text-amber-200", icon: "◷" },
                    { label: "Fee Records", value: feesLoading ? "..." : String(fees.length), note: "Students with fee records", style: "border-violet-400/20 bg-violet-500/10", color: "text-violet-200", icon: "▤" },
                  ].map((item) => (
                    <div key={item.label} className={`rounded-xl border p-5 ${item.style}`}>
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-slate-300">{item.label}</p>
                        <span className={`text-xl ${item.color}`}>{item.icon}</span>
                      </div>
                      <p className="mt-4 break-words text-2xl font-bold text-white">{feesLoading ? "..." : item.value}</p>
                      <p className="mt-2 text-xs text-slate-400">{item.note}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-cyan-400/20 bg-[#0d162b]/95 p-5 md:p-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">Record a Payment</h3>
                      <p className="mt-1 text-xs text-slate-400">Record an offline payment and automatically update the student's balance.</p>
                    </div>
                    <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200">Manual entry</span>
                  </div>

                  {paymentSuccess && (
                    <div className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">{paymentSuccess}</div>
                  )}
                  {paymentError && (
                    <div className="mb-4 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm text-red-300">{paymentError}</div>
                  )}

                  <form onSubmit={submitFeePayment} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="block text-xs text-slate-300">
                      Student fee record
                      <select
                        value={selectedPaymentFeeId}
                        onChange={(e) => { setSelectedPaymentFeeId(e.target.value); setPaymentError(""); setPaymentSuccess(""); }}
                        required
                        disabled={feesLoading || fees.length === 0 || paymentSaving}
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      >
                        <option value="">Select a student</option>
                        {fees.map((fee) => (
                          <option key={fee.fee_id} value={String(fee.fee_id)}>
                            {fee.full_name} — {fee.course_name} (Balance: {formatCurrency(fee.balance_amount)})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs text-slate-300">
                      Amount received (₹)
                      <input
                        type="number"
                        min="0.01"
                        max={selectedPaymentFee ? Number(selectedPaymentFee.balance_amount) : undefined}
                        step="0.01"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        required
                        disabled={paymentSaving}
                        placeholder="Enter amount"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      />
                    </label>

                    <label className="block text-xs text-slate-300">
                      Payment method
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        required
                        disabled={paymentSaving}
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      >
                        <option value="">Select method</option>
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Card</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Other">Other</option>
                      </select>
                    </label>

                    <label className="block text-xs text-slate-300">
                      Payment date
                      <input
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        required
                        disabled={paymentSaving}
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      />
                    </label>

                    <label className="block text-xs text-slate-300">
                      Transaction reference (optional)
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        disabled={paymentSaving}
                        placeholder="UPI reference / receipt number"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      />
                    </label>

                    <label className="block text-xs text-slate-300 md:col-span-2">
                      Remarks (optional)
                      <textarea
                        value={paymentRemarks}
                        onChange={(e) => setPaymentRemarks(e.target.value)}
                        disabled={paymentSaving}
                        rows={2}
                        placeholder="Add a note about this payment"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-[#080e20] px-3 py-3 text-sm text-white outline-none focus:border-cyan-400/50"
                      />
                    </label>

                    {selectedPaymentFee && (
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 md:col-span-2">
                        <p className="mb-3 text-xs font-semibold text-slate-300">Selected student balance</p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div><p className="text-[10px] text-slate-500">TOTAL FEE</p><p className="mt-1 font-semibold">{formatCurrency(selectedPaymentFee.total_fee)}</p></div>
                          <div><p className="text-[10px] text-slate-500">ALREADY PAID</p><p className="mt-1 font-semibold text-emerald-300">{formatCurrency(selectedPaymentFee.amount_paid)}</p></div>
                          <div><p className="text-[10px] text-slate-500">BALANCE BEFORE PAYMENT</p><p className="mt-1 font-semibold text-amber-200">{formatCurrency(selectedPaymentFee.balance_amount)}</p></div>
                        </div>
                        <p className="mt-3 text-xs text-cyan-200">After this payment: {formatCurrency(Math.max(0, Number(selectedPaymentFee.balance_amount) - (Number(paymentAmount) || 0)))} remaining</p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
                      <p className="text-[11px] leading-5 text-slate-500">The amount cannot exceed the student's outstanding balance. Saving creates a payment-history entry.</p>
                      <button
                        type="submit"
                        disabled={paymentSaving || feesLoading || !selectedPaymentFee || !paymentAmount || Number(paymentAmount) <= 0}
                        className="rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {paymentSaving ? "Saving payment..." : "＋ Record Payment"}
                      </button>
                    </div>
                  </form>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0d162b]/90 p-5">
                  <h3 className="font-semibold">Payment Status Overview</h3>
                  <p className="mt-1 text-xs text-slate-400">Current status of student fee records.</p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4"><p className="text-xs text-emerald-200">Paid</p><p className="mt-2 text-2xl font-bold">{feesLoading ? "..." : feeSummary?.paidCount ?? 0}</p></div>
                    <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-4"><p className="text-xs text-amber-200">Pending</p><p className="mt-2 text-2xl font-bold">{feesLoading ? "..." : feeSummary?.pendingCount ?? 0}</p></div>
                    <div className="rounded-xl border border-blue-400/20 bg-blue-500/10 p-4"><p className="text-xs text-blue-200">Partially Paid</p><p className="mt-2 text-2xl font-bold">{feesLoading ? "..." : feeSummary?.partiallyPaidCount ?? 0}</p></div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d162b]/90">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
                    <div><h3 className="font-semibold">Student Fee Records</h3><p className="mt-1 text-xs text-slate-400">{filteredFees.length} matching record(s)</p></div>
                    <span className="text-xs text-slate-500">Search using the field above</span>
                  </div>
                  {feesLoading ? (
                    <div className="p-10 text-center text-sm text-slate-400">Loading fee records...</div>
                  ) : feesError ? (
                    <div className="p-8 text-center text-sm text-red-300">Fee records could not be loaded.</div>
                  ) : filteredFees.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-400">No fee records found.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[900px] text-left text-sm">
                        <thead className="bg-white/[0.035] text-xs text-slate-400"><tr>{["Fee ID", "Student", "Course", "Total Fee", "Paid", "Balance", "Status"].map((h) => <th key={h} className="px-5 py-4 font-medium">{h}</th>)}</tr></thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {filteredFees.map((fee) => {
                            const status = (fee.payment_status || "Pending").toLowerCase();
                            const statusClass = status === "paid" ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : status === "partially paid" ? "border-blue-400/20 bg-blue-400/10 text-blue-300" : "border-amber-400/20 bg-amber-400/10 text-amber-300";
                            return <tr key={fee.fee_id} className="hover:bg-white/[0.025]">
                              <td className="px-5 py-4 text-slate-400">#{fee.fee_id}</td>
                              <td className="px-5 py-4"><p className="font-medium text-white">{fee.full_name}</p><p className="mt-1 text-xs text-slate-500">{fee.email}</p></td>
                              <td className="px-5 py-4 text-slate-300">{fee.course_name}</td>
                              <td className="px-5 py-4 text-slate-200">{formatCurrency(fee.total_fee)}</td>
                              <td className="px-5 py-4 text-emerald-300">{formatCurrency(fee.amount_paid)}</td>
                              <td className="px-5 py-4 text-amber-200">{formatCurrency(fee.balance_amount)}</td>
                              <td className="px-5 py-4"><span className={`inline-flex rounded-full border px-3 py-1 text-xs ${statusClass}`}>{fee.payment_status || "Pending"}</span></td>
                            </tr>;
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d162b]/90">
                  <div className="border-b border-white/10 p-5"><h3 className="font-semibold">Payment History</h3><p className="mt-1 text-xs text-slate-400">Recorded payment transactions.</p></div>
                  {feesLoading ? <div className="p-8 text-center text-sm text-slate-400">Loading payment history...</div> : payments.length === 0 ? <div className="p-8 text-center text-sm text-slate-400">No payment transactions have been recorded yet.</div> : (
                    <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm">
                      <thead className="bg-white/[0.035] text-xs text-slate-400"><tr>{["Payment ID", "Student", "Course", "Amount", "Method", "Reference", "Payment Date", "Receipt"].map((h) => <th key={h} className="px-5 py-4 font-medium">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-white/[0.06]">{payments.map((payment) => <tr key={payment.payment_id} className="hover:bg-white/[0.025]">
                        <td className="px-5 py-4 text-slate-400">#{payment.payment_id}</td><td className="px-5 py-4 text-white">{payment.full_name}</td><td className="px-5 py-4 text-slate-300">{payment.course_name}</td><td className="px-5 py-4 text-emerald-300">{formatCurrency(payment.amount)}</td><td className="px-5 py-4 text-slate-300">{payment.payment_method || "—"}</td><td className="px-5 py-4 text-slate-400">{payment.transaction_reference || "—"}</td><td className="px-5 py-4 text-slate-400">{payment.payment_date ? new Date(payment.payment_date).toLocaleDateString("en-IN") : "—"}</td><td className="px-5 py-4"><button type="button" onClick={() => generatePaymentReceipt(payment)} className="whitespace-nowrap rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20">↗ Generate Receipt</button></td>
                      </tr>)}</tbody>
                    </table></div>
                  )}
                </div>
              </section>
            )}

            {/* Full AI assistant */}
            {view === "AI Assistant" && (
              <section className="mx-auto flex max-w-5xl flex-col overflow-hidden rounded-2xl border border-blue-400/20 bg-[#0d162b]/95 shadow-2xl shadow-blue-950/20">
                <div className="border-b border-white/10 p-5">
                  <button
                    onClick={() => navigateTo("Dashboard")}
                    className="mb-3 text-xs text-blue-300 hover:text-white"
                  >
                    ← Back to dashboard
                  </button>
                  <h2 className="text-2xl font-bold">
                    ✦ Institution AI Assistant
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Your AI-powered institutional operations assistant.
                  </p>
                </div>
                {renderChat(true)}
              </section>
            )}

            <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5 text-[10px] text-slate-500">
              <span>Institution Intelligence AI Platform</span>
              <span>Next.js · MySQL · n8n</span>
            </footer>
          </div>
        </section>

        {/* Expanded assistant overlay */}
        {assistantExpanded && view === "Dashboard" && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
            <section className="flex h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-blue-400/30 bg-[#0c152b] shadow-2xl shadow-blue-950/40">
              <div className="flex items-center justify-between border-b border-white/10 p-4">
                <div>
                  <p className="font-semibold">
                    ✦ Institution AI Assistant
                  </p>
                  <p className="mt-1 text-xs text-emerald-300">
                    Connected through n8n
                  </p>
                </div>
                <button
                  onClick={() => setAssistantExpanded(false)}
                  className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5"
                >
                  ✕ Close
                </button>
              </div>
              {renderChat(true)}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
