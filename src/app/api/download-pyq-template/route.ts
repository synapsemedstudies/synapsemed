import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

export async function GET() {
  const sampleData = [
    {
      question_type: "laq",
      marks: 10,
      repeat_years: "2024, 2022, 2020",
      exam_name: "University Annual Exam",
      question_text:
        "Describe the Brachial Plexus under: Formation, Trunks, Divisions, Cords, and Branches. Discuss clinical features of Erb-Duchenne Palsy.",
      model_answer:
        "### 1. Formation\nFormed by anterior primary rami of C5–T1 spinal nerves.\n\n### 2. Erb's Palsy\n* Site: Erb's point (C5, C6)\n* Deformity: Waiter's tip hand",
    },
    {
      question_type: "saq",
      marks: 5,
      repeat_years: "2023, 2021",
      exam_name: "University Supple Exam",
      question_text: "Write a short note on Klumpke's Paralysis.",
      model_answer:
        "### 1. Root Value\nLower trunk injury involving **C8 and T1**.\n\n### 2. Deformity\nClaw hand (Main en griffe) with possible Horner's syndrome.",
    },
    {
      question_type: "case",
      marks: 5,
      repeat_years: "2024",
      exam_name: "University Terminal Exam",
      question_text:
        "A 32-year-old cyclist fell on his right shoulder and presents with an adducted, internally rotated arm and pronated forearm. State the diagnosis and injured point.",
      model_answer:
        "### Diagnosis\n**Erb-Duchenne Palsy (C5, C6)** due to injury at **Erb's point**.",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "PYQQuestions");

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Disposition": 'attachment; filename="sample_pyq_upload_template.xlsx"',
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });
}
