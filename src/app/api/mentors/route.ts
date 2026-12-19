import { NextResponse } from "next/server";
import pool from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rows] = await pool.execute(`
      SELECT
        mentor_id,
        full_name,
        email,
        phone,
        specialization,
        status,
        created_at
      FROM mentors
      ORDER BY mentor_id DESC
    `);

    const mentors = rows as any[];

    return NextResponse.json({
      success: true,
      count: mentors.length,
      mentors,
    });
  } catch (error) {
    console.error("Mentors API error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to fetch mentors." },
      { status: 500 }
    );
  }
}