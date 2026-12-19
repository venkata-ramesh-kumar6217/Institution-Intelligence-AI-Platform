
import { NextResponse } from "next/server";
import pool from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rows] = await pool.execute(`
      SELECT
        course_id,
        course_name,
        course_code,
        description,
        duration_months,
        course_fee,
        status,
        created_at
      FROM courses
      WHERE status = 'Active'
      ORDER BY course_id DESC
    `);

    const courses = rows as any[];

    return NextResponse.json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error("Courses API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch active courses.",
      },
      { status: 500 }
    );
  }
}
