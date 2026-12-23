# SynapseMed Admin Guide: How to Upload Questions

This guide covers uploading **MCQ Quizzes** and **Previous Year Questions (PYQs)** in the SynapseMed Admin Portal. Only the **first worksheet** of an `.xlsx` file is read during bulk imports, and **Row 1** must contain column headers.

---

## 1. Uploading MCQ Quizzes

Navigate to the **Quizzes** section in the Admin Portal (`Create & Publish Quizzes`). You can author quizzes using either tab:

- **Interactive Form**: Add questions one by one directly in the browser.
- **Bulk Excel Import (`.xlsx`)**: Upload a spreadsheet of MCQs and publish in one step.

### Step-by-Step (Excel Upload)

1. **Download the Template** (optional): Fetch `sample_quiz_upload_template.xlsx` from `/api/download-template`.
2. **Prepare Your `.xlsx` File** using the columns below.
3. **Upload & Validate**: Drag and drop (or select) the `.xlsx` file. The portal validates every row before enabling **Publish** and reports any errors with their exact spreadsheet row number (`Row 2+`).
4. **Set Metadata & Publish**: Enter the **Quiz Title** (auto-filled from the filename if left blank) and **Duration (minutes)** (default `15`), then click **Publish**.

### MCQ Excel Column Specification

| Column | Required | Accepted Aliases | Validation Rules |
| :--- | :---: | :--- | :--- |
| `question_number` | Yes | `q_no`, `question_no`, `qnum`, `#` | Positive integer (`1`, `2`, `3`, …) |
| `question_text` | Yes | `question`, `q_text`, `stem` | Minimum 5 characters |
| `option_a` | Yes | `a`, `opt_a`, `optiona` | Non-empty text |
| `option_b` | Yes | `b`, `opt_b`, `optionb` | Non-empty text |
| `option_c` | Yes | `c`, `opt_c`, `optionc` | Non-empty text |
| `option_d` | Yes | `d`, `opt_d`, `optiond` | Non-empty text |
| `correct_option` | Yes | `answer`, `correct`, `ans` | Must be `A`, `B`, `C`, or `D` (case-insensitive) |
| `marks` | No | — | Number `> 0` (defaults to `4`) |
| `negative_marks` | No | `neg_marks`, `penalty` | Number `>= 0` (defaults to `1`) |
| `chapter_slug` | No | `slug`, `chapter` | Optional chapter identifier (e.g. `cardio-ch01-valvular`) |
| `explanation` | No | `rationale`, `solution` | Optional answer rationale shown after submission |

---

## 2. Uploading Previous Year Questions (PYQs)

Open the **PYQ Manager** in the Admin Portal. Before adding questions, **select an existing Subject and Chapter** (or create them in the left panel).

### Option A: Single Question (Manual Form)
1. Select **Question Type**: `laq` (default 10 marks), `saq` (default 5 marks), or `case` (default 10 marks).
2. Fill in **Question Text** and **Model Answer** (both required).
3. Optionally adjust **Marks**, **Repeat Years** (e.g. `2024, 2022, 2019`), and **Exam Name** (defaults to `University Exam`).
4. Submit to save directly to the selected chapter.

### Option B: Bulk Excel Import (`.xlsx`)
1. Select the target **Subject** and **Chapter**, then switch to the **Import** tab.
2. Upload an `.xlsx` file with the following columns:

| Column | Required | Accepted Aliases | Notes / Defaults |
| :--- | :---: | :--- | :--- |
| `question_text` | Yes | `question` | Cannot be empty |
| `model_answer` | Yes | `answer` | Cannot be empty |
| `question_type` | No | `type` | `laq`, `saq`, or `case` (defaults to `saq`) |
| `marks` | No | — | Defaults to `10` for `laq`, `5` otherwise |
| `repeat_years` | No | `years` | e.g. `2024, 2022, 2019` |
| `exam_name` | No | `exam` | Defaults to `University Exam` |

3. Review any row errors shown, then confirm the bulk import.

---

## 3. Common Upload Errors & Fixes

- **"Spreadsheet is empty"**: Ensure data is on the **first tab** of the `.xlsx` workbook and starts on Row 2 below the header row.
- **"Correct option must be A, B, C, or D"**: Remove extra words like `"Option B"` or `"B)"`—use only the single letter `A`, `B`, `C`, or `D`.
- **"Question text must be at least 5 characters"**: Check for blank trailing rows in Excel; delete empty rows and re-save.
