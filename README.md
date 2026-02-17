# FinalSay – Complex Decision Matrix Tool

FinalSay is a small web application that helps you make complex decisions (job offers, homes, etc.)
using multi‑criteria decision‑making methods:

- **TOPSIS** – ranks alternatives based on their distance from an ideal best and worst option.
- **AHP‑style weighted scoring** – uses your numeric weights by default (pairwise comparisons can be added)
  and applies them in a weighted sum model.

Backend is built with **FastAPI**, frontend is a minimal **Bootstrap 5 + vanilla JS** interface.

---

## 1. Install & run (Windows / PyCharm friendly)

From the project root (`FinalSay`):

```bash
python -m venv .venv
.venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

Then start the development server:

```bash
python main.py
```

You should see Uvicorn start on `http://127.0.0.1:8000`.

Open a browser and go to:

```text
http://127.0.0.1:8000/
```

You will see the **FinalSay** UI.

---

## 2. How to use the app

1. **Define criteria**
   - In the left column, add rows like `Salary`, `Commute`, `Growth`, etc.
   - Set a **weight** for each (relative importance).
   - Choose if each criterion is a **Benefit** (higher is better) or **Cost** (lower is better).

2. **Add alternatives**
   - In the middle column, add options such as `Offer A`, `Offer B`, `Offer C`.
   - For every criterion, fill in a numeric **score** for each alternative (e.g. 1–10, or actual values like salary).

3. **Choose method & run**
   - On the right column, choose:
     - **TOPSIS** – pure distance‑based ranking.
     - **AHP** – uses a simplified AHP‑style weighting plus a weighted sum.
   - Click **“Run FinalSay”**.

4. **Read the results**
   - The table shows **Rank**, **Alternative name**, and **Score**.
   - For AHP, you also see:
     - Computed **criterion weights**.
     - **Consistency ratio** (CR); values under 0.1 are typically considered acceptable.

---

## 3. Project structure

- `main.py` – FastAPI app, API endpoints and HTML serving.
- `mcdm.py` – Implementation of **TOPSIS** and simplified **AHP** logic.
- `templates/index.html` – Main HTML page with Bootstrap layout.
- `static/css/styles.css` – Custom styling for a modern‑looking UI.
- `static/js/app.js` – Client‑side logic that:
  - Manages criteria and alternatives.
  - Sends requests to `/api/topsis` and `/api/ahp`.
  - Renders ranked results.
- `requirements.txt` – Python dependencies.

---

## 4. Notes

- This implementation is designed to be **easy to run and experiment with**.
- The AHP module here is a simplified variant suitable for interactive decision support; if you
  need a full AHP questionnaire UI (all pairwise comparisons), that can be added on top of this base.

---

## 5. Sharing / repo hygiene

This repo includes a `.gitignore` that excludes local environment folders like `.venv/` and `.idea/`.

