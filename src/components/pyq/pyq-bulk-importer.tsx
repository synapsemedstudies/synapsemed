"use client";

import React, { useRef, useState } from "react";
import { importPYQsBulk } from "@/actions/pyq";
import {
  validatePYQExcelRows,
  type PYQInput,
  type PYQRowValidationError,
} from "@/lib/validators/pyq";

interface PYQBulkImporterProps {
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  onImported: (insertedCount: number) => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const PREVIEW_LIMIT = 20;

export function PYQBulkImporter({
  subjectId,
  chapterId,
  chapterTitle,
  onImported,
  onNotify,
}: PYQBulkImporterProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedRows, setParsedRows] = useState<PYQInput[]>([]);
  const [parseErrors, setParseErrors] = useState<PYQRowValidationError[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  const resetFile = () => {
    setParsedRows([]);
    setParseErrors([]);
    setTotalRows(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!subjectId || !chapterId) {
      onNotify("error", "Please select a Subject and Chapter before uploading an Excel file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setParseErrors([]);
    setParsedRows([]);
    setTotalRows(0);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const XLSX = await import("xlsx");
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) {
          setParseErrors([{ rowNumber: 0, field: "file", message: "Workbook contains no sheets." }]);
          return;
        }
        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
          defval: "",
        });

        if (rawJson.length === 0) {
          setParseErrors([{ rowNumber: 0, field: "sheet", message: "Spreadsheet has no data rows." }]);
          return;
        }

        const result = validatePYQExcelRows(rawJson, subjectId, chapterId);
        setParsedRows(result.validRows);
        setParseErrors(result.errors);
        setTotalRows(result.totalRows);
      } catch {
        setParseErrors([
          {
            rowNumber: 0,
            field: "file",
            message: "Could not parse Excel spreadsheet. Ensure it is a valid .xlsx file.",
          },
        ]);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0 || parseErrors.length > 0 || !chapterId) return;

    setIsImporting(true);
    const res = await importPYQsBulk(parsedRows);
    setIsImporting(false);

    if (res.success && typeof res.insertedCount === "number") {
      onNotify("success", `Successfully imported ${res.insertedCount} questions!`);
      resetFile();
      onImported(res.insertedCount);
    } else {
      onNotify("error", res.error || "Failed to import rows.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="p-5 rounded-xl border border-dashed border-white/20 bg-white/[0.02] flex flex-col items-center justify-center text-center gap-2">
        <span className="material-symbols-outlined text-indigo-400 text-[32px]">
          upload_file
        </span>
        <p className="text-xs text-white font-medium">
          Select an Excel (.xlsx) file with university PYQ questions
        </p>
        <p className="text-[11px] text-slate-400 max-w-lg">
          Required columns: <code className="text-sky-300">question_type</code> (laq/saq/case),{" "}
          <code className="text-sky-300">marks</code>,{" "}
          <code className="text-sky-300">question_text</code>,{" "}
          <code className="text-sky-300">model_answer</code>. Optional:{" "}
          <code className="text-slate-300">repeat_years</code>,{" "}
          <code className="text-slate-300">exam_name</code>.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileChange}
            className="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500 cursor-pointer"
          />
          <a
            href="/api/download-pyq-template"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-sky-300 transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]">download</span>
            <span>Download PYQ Template</span>
          </a>
        </div>
      </div>

      {/* Validation Errors */}
      {parseErrors.length > 0 && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex flex-col gap-1.5">
          <p className="font-bold">
            Found {parseErrors.length} validation error{parseErrors.length === 1 ? "" : "s"} — fix
            your spreadsheet and re-upload before importing:
          </p>
          <ul className="list-disc list-inside space-y-0.5 max-h-40 overflow-y-auto">
            {parseErrors.slice(0, 50).map((err, i) => (
              <li key={i}>
                {err.rowNumber > 0 ? (
                  <span>
                    Row {err.rowNumber} (<code className="text-rose-200">{err.field}</code>):{" "}
                    {err.message}
                  </span>
                ) : (
                  <span>{err.message}</span>
                )}
              </li>
            ))}
          </ul>
          {parseErrors.length > 50 && (
            <p className="text-[11px] text-rose-200/80">
              Showing first 50 of {parseErrors.length} errors.
            </p>
          )}
        </div>
      )}

      {/* Parsed Rows Preview */}
      {parsedRows.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-300 font-semibold">
              {parseErrors.length === 0
                ? `Validated ${parsedRows.length} of ${totalRows} rows — ready to import into "${chapterTitle}"`
                : `${parsedRows.length} valid rows parsed (${parseErrors.length} errors must be fixed to enable import)`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetFile}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={isImporting || parseErrors.length > 0}
                className="px-4 py-2 rounded-xl liquid-btn-primary text-white text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isImporting ? "Importing..." : `Confirm & Import ${parsedRows.length} Rows`}
              </button>
            </div>
          </div>

          <div className="max-h-64 overflow-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 border-b border-white/10 text-slate-300 font-mono sticky top-0">
                <tr>
                  <th className="p-2">#</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Marks</th>
                  <th className="p-2">Exam / Years</th>
                  <th className="p-2">Question</th>
                  <th className="p-2">Answer Snippet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300">
                {parsedRows.slice(0, PREVIEW_LIMIT).map((r, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    <td className="p-2 font-mono text-[10px] text-slate-500">{i + 1}</td>
                    <td className="p-2 uppercase font-mono text-[10px]">{r.questionType}</td>
                    <td className="p-2">{r.marks}M</td>
                    <td className="p-2 font-mono text-[10px] whitespace-nowrap">
                      {r.examName}
                      {r.repeatYears ? ` • ${r.repeatYears}` : ""}
                    </td>
                    <td className="p-2 truncate max-w-[200px]">{r.questionText}</td>
                    <td className="p-2 truncate max-w-[180px] text-slate-400">
                      {r.modelAnswer}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsedRows.length > PREVIEW_LIMIT && (
            <p className="text-[11px] text-slate-400 text-right">
              Showing first {PREVIEW_LIMIT} of {parsedRows.length} validated rows.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
