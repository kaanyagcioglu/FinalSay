r"""
FinalSay – Complex Decision Matrix Tool (FastAPI)

First‑time setup (Windows / PowerShell):

    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    pip install --upgrade pip
    pip install -r requirements.txt

Or install packages directly (not recommended if you have requirements.txt):

    pip install fastapi uvicorn[standard] jinja2 numpy
"""

from typing import Dict, List, Literal

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from mcdm import run_ahp, run_topsis


class Criterion(BaseModel):
    name: str
    weight: float
    direction: Literal["benefit", "cost"] = "benefit"


class Alternative(BaseModel):
    name: str
    scores: Dict[str, float]


class PairwiseComparison(BaseModel):
    i: int
    j: int
    value: float


class AhpCriterion(BaseModel):
    name: str
    weight: float
    direction: Literal["benefit", "cost"] = "benefit"


class TopsisRequest(BaseModel):
    criteria: List[Criterion]
    alternatives: List[Alternative]


class AhpRequest(BaseModel):
    criteria: List[AhpCriterion]
    comparisons: List[PairwiseComparison]
    alternatives: List[Alternative]


app = FastAPI(
    title="FinalSay",
    description="Complex Decision Matrix Tool using AHP and TOPSIS",
)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


@app.get("/", response_class=HTMLResponse)
async def index(request: Request) -> HTMLResponse:
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/api/topsis")
async def api_topsis(payload: TopsisRequest):
    """
    Run TOPSIS on the provided criteria and alternatives.
    """
    result = run_topsis(payload.criteria, payload.alternatives)
    return result


@app.post("/api/ahp")
async def api_ahp(payload: AhpRequest):
    """
    Run an AHP-based weighted scoring model.
    """
    result = run_ahp(payload.criteria, payload.comparisons, payload.alternatives)
    return result


if __name__ == "__main__":
    import uvicorn

    # Note: reload=True starts a separate reloader process which can be confusing
    # in some IDEs; we keep it False here for a single clean server instance.
    uvicorn.run("main:app", host="127.0.0.1", port=8000)