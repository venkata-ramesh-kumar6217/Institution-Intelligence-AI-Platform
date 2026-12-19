
import { NextResponse } from "next/server";
import pool from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rows] = await pool.execute(
      `SELECT
        student_id,
        full_name,
        email,
        phone,
        course_name,
        mentor_id,
        registration_date,
        status
      FROM students
      ORDER BY student_id DESC
      LIMIT 500`
    );

    const students = rows as any[];

    return NextResponse.json({
      success: true,
      count: students.length,
      students,
    });
  } catch (error: any) {
  console.error("Students API error:", error);

  return NextResponse.json(
    {
      success: false,
      error: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage,
    },
    { status: 500 }
  );
}
}
