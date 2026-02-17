// Simple client-side model ----------------------------------------------------

function generateId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return `id_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

function createCriterionRow(index, name = "", weight = 1, direction = "benefit") {
    const row = document.createElement("div");
    row.className = "criterion-row d-flex align-items-center gap-2";
    row.dataset.index = index.toString();
    row.dataset.critId = generateId();

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.className = "form-control form-control-sm";
    nameInput.placeholder = "Name";
    nameInput.value = String(name ?? "");
    nameInput.dataset.field = "name";

    const weightInput = document.createElement("input");
    weightInput.type = "number";
    weightInput.step = "0.01";
    weightInput.min = "0";
    weightInput.className = "form-control form-control-sm";
    weightInput.style.maxWidth = "90px";
    weightInput.placeholder = "Weight (1–9)";
    weightInput.value = String(weight ?? 0);
    weightInput.dataset.field = "weight";

    const directionSelect = document.createElement("select");
    directionSelect.className = "form-select form-select-sm";
    directionSelect.style.maxWidth = "110px";
    directionSelect.dataset.field = "direction";

    const benefitOpt = document.createElement("option");
    benefitOpt.value = "benefit";
    benefitOpt.textContent = "Benefit";

    const costOpt = document.createElement("option");
    costOpt.value = "cost";
    costOpt.textContent = "Cost";

    directionSelect.appendChild(benefitOpt);
    directionSelect.appendChild(costOpt);
    directionSelect.value = direction === "cost" ? "cost" : "benefit";

    const removeBtn = document.createElement("button");
    removeBtn.className = "btn btn-outline-danger btn-sm";
    removeBtn.type = "button";
    removeBtn.dataset.action = "remove-criterion";
    removeBtn.setAttribute("aria-label", "Remove criterion");
    removeBtn.textContent = "×";

    row.appendChild(nameInput);
    row.appendChild(weightInput);
    row.appendChild(directionSelect);
    row.appendChild(removeBtn);

    return row;
}

function createAlternativeRow(index, name = "") {
    const row = document.createElement("div");
    row.className = "alternative-row d-flex align-items-center gap-2";
    row.dataset.index = index.toString();

    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.className = "form-control form-control-sm";
    nameInput.placeholder = "Alternative name";
    nameInput.value = String(name ?? "");
    nameInput.dataset.field = "name";

    const removeBtn = document.createElement("button");
    removeBtn.className = "btn btn-outline-danger btn-sm";
    removeBtn.type = "button";
    removeBtn.dataset.action = "remove-alternative";
    removeBtn.setAttribute("aria-label", "Remove alternative");
    removeBtn.textContent = "×";

    row.appendChild(nameInput);
    row.appendChild(removeBtn);

    return row;
}

function getCriteria() {
    const rows = Array.from(document.querySelectorAll("#criteria-list .criterion-row"));
    return rows
        .map((row) => {
            if (!row.dataset.critId) row.dataset.critId = generateId();
            const name = row.querySelector('[data-field="name"]').value.trim();
            const weightStr = row.querySelector('[data-field="weight"]').value;
            const direction = row.querySelector('[data-field="direction"]').value || "benefit";
            const weight = parseFloat(weightStr || "0");
            return name
                ? { id: row.dataset.critId, name, weight: isNaN(weight) ? 0 : weight, direction }
                : null;
        })
        .filter(Boolean);
}

function getAlternatives() {
    const rows = Array.from(document.querySelectorAll("#alternatives-list .alternative-row"));
    const criteria = getCriteria();
    return rows
        .map((row) => {
            const name = row.querySelector('[data-field="name"]').value.trim();
            if (!name) return null;
            const scores = {};
            let hasMissing = false;
            criteria.forEach((c) => {
                const input = Array.from(row.querySelectorAll("input[data-score-id]")).find(
                    (el) => el.dataset.scoreId === c.id
                );
                if (!input || input.value.trim() === "") {
                    hasMissing = true;
                    scores[c.name] = 0;
                    return;
                }
                const val = parseFloat(input.value);
                scores[c.name] = isNaN(val) ? 0 : val;
            });
            return { name, scores, hasMissing };
        })
        .filter(Boolean);
}

function syncAlternativeScoreInputs() {
    const criteria = getCriteria();
    const altRows = Array.from(document.querySelectorAll("#alternatives-list .alternative-row"));
    altRows.forEach((row) => {
        const existing = new Set(Array.from(row.querySelectorAll("input[data-score-id]")).map((el) => el.dataset.scoreId));

        criteria.forEach((c) => {
            if (!existing.has(c.id)) {
                const input = document.createElement("input");
                input.type = "number";
                input.step = "0.01";
                input.className = "form-control form-control-sm";
                input.placeholder = `${c.name} score (e.g. 1–10)`;
                input.dataset.scoreId = c.id;
                row.insertBefore(input, row.querySelector('[data-action="remove-alternative"]'));
            }
        });

        // Update placeholders + remove inputs for deleted criteria
        Array.from(row.querySelectorAll("input[data-score-id]")).forEach((el) => {
            const crit = criteria.find((c) => c.id === el.dataset.scoreId);
            if (!crit) {
                el.remove();
                return;
            }
            el.placeholder = `${crit.name} score (e.g. 1–10)`;
        });
    });
}

function setStatus(message, type = "muted") {
    const el = document.getElementById("status");
    if (!el) return;
    el.textContent = message;
    el.className = "small mt-3";
    if (type === "error") {
        el.classList.add("text-danger");
    } else if (type === "success") {
        el.classList.add("text-success");
    } else {
        el.classList.add("text-muted");
    }
}

function renderResults(data) {
    const placeholder = document.getElementById("results-placeholder");
    const wrapper = document.getElementById("results-table-wrapper");
    const tbody = document.querySelector("#results-table tbody");
    const meta = document.getElementById("results-meta");

    if (!data || !Array.isArray(data.alternatives) || data.alternatives.length === 0) {
        placeholder.classList.remove("d-none");
        wrapper.classList.add("d-none");
        placeholder.textContent = "No results. Please check your inputs and try again.";
        meta.textContent = "";
        return;
    }

    tbody.innerHTML = "";
    data.alternatives.forEach((alt) => {
        const tr = document.createElement("tr");
        const rank = alt.rank;
        let badgeClass = "badge-rank-other";
        if (rank === 1) badgeClass = "badge-rank-1";
        else if (rank === 2) badgeClass = "badge-rank-2";
        else if (rank === 3) badgeClass = "badge-rank-3";

        const rankTd = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = `badge ${badgeClass} rounded-pill`;
        badge.textContent = String(rank);
        rankTd.appendChild(badge);

        const nameTd = document.createElement("td");
        // Use textContent so user-provided names are not interpreted as HTML.
        nameTd.textContent = String(alt.name ?? "");

        const scoreTd = document.createElement("td");
        const s = Number(alt.score);
        scoreTd.textContent = Number.isFinite(s) ? s.toFixed(4) : "—";

        tr.appendChild(rankTd);
        tr.appendChild(nameTd);
        tr.appendChild(scoreTd);
        tbody.appendChild(tr);
    });

    placeholder.classList.add("d-none");
    wrapper.classList.remove("d-none");
    meta.textContent = `${data.method || "Method"} · ${data.alternatives.length} alternatives`;

    const weightsWrapper = document.getElementById("ahp-weights-wrapper");
    const weightsList = document.getElementById("ahp-weights-list");
    const consistency = document.getElementById("ahp-consistency");

    if (data.method === "AHP" && Array.isArray(data.criteria) && data.criteria.length > 0) {
        weightsWrapper.classList.remove("d-none");
        weightsList.innerHTML = "";
        data.criteria.forEach((c) => {
            const li = document.createElement("li");
            li.className = "list-inline-item me-3";
            li.textContent = `${c.name}: ${(c.weight * 100).toFixed(1)}%`;
            weightsList.appendChild(li);
        });
        if (typeof data.consistency_ratio === "number") {
            const cr = data.consistency_ratio;
            consistency.textContent = `Consistency ratio: ${cr.toFixed(
                3
            )} (values under 0.1 are typically considered good)`;
        } else {
            consistency.textContent = "";
        }
    } else {
        weightsWrapper.classList.add("d-none");
    }
}

async function runAnalysis() {
    const method = document.getElementById("method-select").value;
    const criteria = getCriteria();
    const alternatives = getAlternatives();
    const runBtn = document.getElementById("run-analysis");

    if (criteria.length === 0) {
        setStatus("Please add at least one criterion.", "error");
        return;
    }
    const names = criteria.map((c) => c.name);
    const uniqueNames = new Set(names);
    if (uniqueNames.size !== names.length) {
        setStatus("Criterion names must be unique (duplicate names found).", "error");
        return;
    }
    if (alternatives.length < 2) {
        setStatus("Please add at least two alternatives.", "error");
        return;
    }
    if (alternatives.some((a) => a.hasMissing)) {
        setStatus("Please fill in all scores (empty fields are not allowed).", "error");
        return;
    }

    setStatus("Running analysis...", "muted");
    if (runBtn) runBtn.disabled = true;

    let url = "/api/topsis";
    let payload = { criteria: criteria.map(({ id, ...c }) => c), alternatives: alternatives.map(({ hasMissing, ...a }) => a) };

    if (method === "ahp") {
        const comparisons = [];
        payload = {
            criteria: criteria.map((c) => ({ name: c.name, weight: c.weight, direction: c.direction })),
            comparisons,
            alternatives: alternatives.map(({ hasMissing, ...a }) => a),
        };
        url = "/api/ahp";
    }

    try {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const details = await res.text();
            throw new Error(details || `Server responded with ${res.status}`);
        }
        const data = await res.json();
        renderResults(data);
        setStatus("Analysis complete. See ranked alternatives below.", "success");
    } catch (err) {
        console.error(err);
        const msg = String(err?.message || err || "").trim();
        setStatus(msg ? `Failed: ${msg}` : "Failed to run analysis. See console for details.", "error");
    } finally {
        if (runBtn) runBtn.disabled = false;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const criteriaList = document.getElementById("criteria-list");
    const alternativesList = document.getElementById("alternatives-list");
    const addCriterionBtn = document.getElementById("add-criterion");
    const addAlternativeBtn = document.getElementById("add-alternative");
    const runBtn = document.getElementById("run-analysis");
    const methodSelect = document.getElementById("method-select");
    const ahpNote = document.getElementById("ahp-note");

    // Initial rows
    criteriaList.appendChild(createCriterionRow(0, "Salary", 5, "benefit"));
    criteriaList.appendChild(createCriterionRow(1, "Commute", 3, "cost"));
    criteriaList.appendChild(createCriterionRow(2, "Growth", 4, "benefit"));

    alternativesList.appendChild(createAlternativeRow(0, "Option A"));
    alternativesList.appendChild(createAlternativeRow(1, "Option B"));

    syncAlternativeScoreInputs();

    addCriterionBtn.addEventListener("click", () => {
        const index = criteriaList.querySelectorAll(".criterion-row").length;
        criteriaList.appendChild(createCriterionRow(index));
        syncAlternativeScoreInputs();
    });

    addAlternativeBtn.addEventListener("click", () => {
        const index = alternativesList.querySelectorAll(".alternative-row").length;
        alternativesList.appendChild(createAlternativeRow(index));
        syncAlternativeScoreInputs();
    });

    criteriaList.addEventListener("click", (ev) => {
        const target = ev.target;
        if (target.matches('[data-action="remove-criterion"]')) {
            target.closest(".criterion-row").remove();
            syncAlternativeScoreInputs();
        }
    });

    alternativesList.addEventListener("click", (ev) => {
        const target = ev.target;
        if (target.matches('[data-action="remove-alternative"]')) {
            target.closest(".alternative-row").remove();
        }
    });

    criteriaList.addEventListener("change", () => {
        syncAlternativeScoreInputs();
    });

    methodSelect.addEventListener("change", () => {
        if (methodSelect.value === "ahp") {
            ahpNote.classList.remove("d-none");
        } else {
            ahpNote.classList.add("d-none");
        }
    });

    runBtn.addEventListener("click", () => {
        runAnalysis();
    });
});

