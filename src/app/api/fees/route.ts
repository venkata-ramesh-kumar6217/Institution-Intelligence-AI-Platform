import { NextRequest, NextResponse } from "next/server";
import pool from "../../../lib/db";

export const dynamic = "force-dynamic";

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

// GET: return the current fee ledger and payment history.
export async function GET() {
  try {
    const [feeRows] = await pool.query(
      `SELECT
        sf.fee_id,
        sf.student_id,
        s.full_name,
        s.email,
        s.phone,
        s.course_name,
        sf.total_fee,
        sf.amount_paid,
        sf.balance_amount,
        sf.payment_status,
        sf.created_at,
        sf.updated_at
      FROM student_fees sf
      INNER JOIN students s ON s.student_id = sf.student_id
      ORDER BY sf.fee_id DESC`
    );

    const [paymentRows] = await pool.query(
      `SELECT
        fp.payment_id,
        fp.fee_id,
        sf.student_id,
        s.full_name,
        s.course_name,
        fp.amount,
        fp.payment_method,
        fp.transaction_reference,
        fp.payment_date,
        fp.remarks
      FROM fee_payments fp
      INNER JOIN student_fees sf ON sf.fee_id = fp.fee_id
      INNER JOIN students s ON s.student_id = sf.student_id
      ORDER BY fp.payment_date DESC, fp.payment_id DESC`
    );

    const fees = feeRows as any[];
    const payments = paymentRows as any[];

    const summary = {
      totalStudents: fees.length,
      totalFee: fees.reduce((sum, fee) => sum + toNumber(fee.total_fee), 0),
      amountCollected: fees.reduce((sum, fee) => sum + toNumber(fee.amount_paid), 0),
      outstandingBalance: fees.reduce((sum, fee) => sum + toNumber(fee.balance_amount), 0),
      paidCount: fees.filter((fee) => String(fee.payment_status).toLowerCase() === "paid").length,
      pendingCount: fees.filter((fee) => String(fee.payment_status).toLowerCase() === "pending").length,
      partiallyPaidCount: fees.filter((fee) => String(fee.payment_status).toLowerCase() === "partially paid").length,
    };

    return NextResponse.json({ success: true, summary, fees, payments });
  } catch (error: any) {
    console.error("GET /api/fees error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Unable to load fee records.",
        code: error?.code,
        sqlMessage: error?.sqlMessage,
      },
      { status: 500 }
    );
  }
}

// POST: record a manual payment and update the fee ledger atomically.
export async function POST(request: NextRequest) {
  let connection: any;

  try {
    const body = await request.json();
    const feeId = Number(body.feeId);
    const amount = Number(body.amount);
    const paymentMethod = String(body.paymentMethod || "").trim();
    const paymentDate = String(body.paymentDate || "").trim();
    const transactionReference = body.transactionReference
      ? String(body.transactionReference).trim()
      : null;
    const remarks = body.remarks ? String(body.remarks).trim() : null;

    const allowedMethods = ["Cash", "UPI", "Bank Transfer", "Card", "Cheque", "Other"];

    if (!Number.isSafeInteger(feeId) || feeId <= 0) {
      return NextResponse.json({ success: false, error: "A valid fee record is required." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
      return NextResponse.json({ success: false, error: "Enter a valid payment amount greater than zero." }, { status: 400 });
    }
    if (!allowedMethods.includes(paymentMethod)) {
      return NextResponse.json({ success: false, error: "Select a valid payment method." }, { status: 400 });
    }
    const parsedPaymentDate = new Date(`${paymentDate}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate) ||
      Number.isNaN(parsedPaymentDate.getTime()) ||
      parsedPaymentDate.toISOString().slice(0, 10) !== paymentDate
    ) {
      return NextResponse.json({ success: false, error: "Select a valid payment date." }, { status: 400 });
    }
    if (transactionReference && transactionReference.length > 150) {
      return NextResponse.json({ success: false, error: "Transaction reference must be 150 characters or fewer." }, { status: 400 });
    }
    if (remarks && remarks.length > 500) {
      return NextResponse.json({ success: false, error: "Remarks must be 500 characters or fewer." }, { status: 400 });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [feeRows] = await connection.execute(
      `SELECT fee_id, student_id, total_fee, amount_paid, balance_amount
       FROM student_fees
       WHERE fee_id = ?
       FOR UPDATE`,
      [feeId]
    );

    const fee = (feeRows as any[])[0];
    if (!fee) {
      await connection.rollback();
      return NextResponse.json({ success: false, error: "Fee record not found." }, { status: 404 });
    }

    const totalFee = toNumber(fee.total_fee);
    const currentPaid = toNumber(fee.amount_paid);
    const currentBalance = toNumber(fee.balance_amount);
    const roundedAmount = Math.round(amount * 100) / 100;

    if (roundedAmount > currentBalance + 0.000001) {
      await connection.rollback();
      return NextResponse.json(
        { success: false, error: `Payment exceeds the outstanding balance of ₹${currentBalance.toLocaleString("en-IN")}.` },
        { status: 400 }
      );
    }

    const newPaid = Math.round((currentPaid + roundedAmount) * 100) / 100;
    const newBalance = Math.max(0, Math.round((totalFee - newPaid) * 100) / 100);
    const paymentStatus = newBalance <= 0 ? "Paid" : newPaid > 0 ? "Partially Paid" : "Pending";

    await connection.execute(
      `INSERT INTO fee_payments
        (fee_id, amount, payment_method, transaction_reference, payment_date, remarks)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fee.fee_id, roundedAmount, paymentMethod, transactionReference, `${paymentDate} 00:00:00`, remarks]
    );

    await connection.execute(
      `UPDATE student_fees
       SET amount_paid = ?, payment_status = ?, updated_at = NOW()
       WHERE fee_id = ?`,
      [newPaid, paymentStatus, feeId]
    );

    await connection.commit();

    return NextResponse.json({
      success: true,
      message: "Payment recorded successfully.",
      payment: {
        fee_id: feeId,
        amount: roundedAmount,
        amount_paid: newPaid,
        balance_amount: newBalance,
        payment_status: paymentStatus,
        payment_date: paymentDate,
      },
    });
  } catch (error: any) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Payment rollback error:", rollbackError);
      }
    }
    console.error("POST /api/fees error:", error);
    return NextResponse.json(
      { success: false, error: error?.sqlMessage || error?.message || "Unable to record payment." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
