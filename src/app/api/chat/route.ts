
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

const N8N_WEBHOOK_URL =
  process.env.N8N_WEBHOOK_URL ||
  "http://localhost:5678/webhook/institution-chat";

// Extract image data from n8n responses, including nested objects and arrays.
function extractImage(data: any): any | null {
  if (data == null) return null;

  if (typeof data === "string") {
    try {
      return extractImage(JSON.parse(data));
    } catch {
      return null;
    }
  }

  if (Array.isArray(data)) {
    for (const item of data) {
      const image = extractImage(item);
      if (image) return image;
    }
    return null;
  }

  if (typeof data !== "object") return null;

  if (
    typeof data.imageData === "string" &&
    data.imageData.trim()
  ) {
    return data;
  }

  const candidates = [
    data.output,
    data.answer,
    data.response,
    data.body,
    data.data,
    data.result,
    data.content,
  ];

  for (const candidate of candidates) {
    const image = extractImage(candidate);
    if (image) return image;
  }

  return null;
}

// Extract normal text responses from n8n.
function extractAnswer(data: any): string {
  if (data == null) return "";

  if (typeof data === "string") {
    const value = data.trim();

    if (!value) return "";

    try {
      return extractAnswer(JSON.parse(value));
    } catch {
      return value;
    }
  }

  if (Array.isArray(data)) {
    for (const item of data) {
      const answer = extractAnswer(item);
      if (answer) return answer;
    }
    return "";
  }

  if (typeof data !== "object") return "";

  const candidates = [
    data.output,
    data.answer,
    data.response,
    data.text,
    data.content,
    data.body,
    data.data,
    data.result,
  ];

  for (const candidate of candidates) {
    const answer = extractAnswer(candidate);
    if (answer) return answer;
  }

  const modelContent = data.choices?.[0]?.message?.content;

  if (typeof modelContent === "string") {
    return modelContent.trim();
  }

  return "";
}

function validateAnswer(message: string, answer: string): string | null {
  const question = message.toLowerCase();
  const response = answer.toLowerCase();

  const asksCourses = /\b(courses?|course list)\b/.test(question);
  const asksMentors = /\b(mentors?|instructors?)\b/.test(question);
  const asksStudents = /\b(students?|learners?)\b/.test(question);

  const containsStudents =
    /\bstudent_id\b/.test(response) ||
    /\bregistration_date\b/.test(response);

  const containsCourses =
    /\bcourse_code\b/.test(response) ||
    /\bduration_months\b/.test(response);

  const containsMentors =
    /\bspecialization\b/.test(response);

  if (asksCourses && containsStudents && !containsCourses) {
    return "Received student records instead of course information.";
  }

  if (asksMentors && containsStudents && !containsMentors) {
    return "Received student records instead of mentor information.";
  }

  if (asksStudents && containsCourses && !containsStudents) {
    return "Received course information instead of student records.";
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const message = String(body.message || "").trim();
    const sessionId = String(
      body.sessionId || `session-${Date.now()}`
    );

    if (!message) {
      return NextResponse.json(
        { success: false, error: "Please enter a question." },
        { status: 400 }
      );
    }

    console.log("========== CHAT REQUEST ==========");
    console.log("Question:", message);
    console.log("Session:", sessionId);
    console.log("Webhook URL:", N8N_WEBHOOK_URL);

    const n8nResponse = await fetch(N8N_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ message, sessionId }),
      cache: "no-store",
      signal: AbortSignal.timeout(65000),
    });

    const responseText = await n8nResponse.text();

    console.log("n8n Status:", n8nResponse.status);
    console.log("n8n Raw Response:", responseText);

    if (!n8nResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          error: "The n8n workflow returned an error.",
          details: responseText,
        },
        { status: 502 }
      );
    }

    let n8nData: any;

    try {
      n8nData = JSON.parse(responseText);
    } catch {
      n8nData = responseText;
    }

    // IMAGE RESPONSE: Return the image directly to the dashboard.
    const image = extractImage(n8nData);

    if (image) {
      const imageValue = image.imageData.trim();

      const mimeType =
        imageValue.startsWith("data:image/")
          ? imageValue.substring(5, imageValue.indexOf(";"))
          : imageValue.startsWith("/9j/")
            ? "image/jpeg"
            : image.mimeType || "image/png";

      const imageData = imageValue.startsWith("data:image/")
        ? imageValue
        : `data:${mimeType};base64,${imageValue}`;

      const dashboardResponse = {
        success: true,
        type: "image",
        mimeType,
        fileName:
          image.fileName ||
          (mimeType === "image/jpeg"
            ? "generated-image.jpg"
            : "generated-image.png"),
        imageData,
        output: image.message || "Image generated successfully",
        message: image.message || "Image generated successfully",
        sessionId,
      };

      console.log("Image response detected and forwarded.");
      console.log("=================================");

      return NextResponse.json(dashboardResponse, {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      });
    }

    // TEXT RESPONSE: Preserve your existing text/database behavior.
    const answer = extractAnswer(n8nData);

    console.log("Extracted Answer:", answer);

    if (
      !answer ||
      answer.toLowerCase() === "no response generated"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "No valid answer was received from n8n.",
        },
        { status: 502 }
      );
    }

    const validationError = validateAnswer(message, answer);

    if (validationError) {
      console.error("Response validation failed:", validationError);

      return NextResponse.json(
        {
          success: false,
          error: validationError,
          retryRequired: true,
        },
        { status: 502 }
      );
    }

    const dashboardResponse = {
      success: true,
      type: "text",
      output: answer,
      answer,
      sessionId,
    };

    console.log("Dashboard Response:", dashboardResponse);
    console.log("=================================");

    return NextResponse.json(dashboardResponse, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error: any) {
    console.error("Chat API Error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error.name === "TimeoutError"
            ? "The AI workflow timed out. Please try again."
            : "Unable to connect to the AI workflow.",
      },
      { status: 500 }
    );
  }
}
