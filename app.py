"""Hayat Hikâyen: tek sayfa ve isteğe bağlı bir deneme ucu. Yerelde: uvicorn app:app --reload"""
import hmac
import os
import time
from pathlib import Path
from typing import Literal
from urllib.parse import unquote

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import chapter

WEB = Path(__file__).parent / "web"
BASE = "/hayathikayen"  # Sayfa portfolyo sitesinin bu yolundan da sunulur; bütün adresler bununla başlar.
HOURLY_LIMIT = 6        # Kişi başına.
HOURLY_TOTAL = 60       # Herkes için. Bellekte tutulur; asıl bütçe sınırı Console'daki harcama limitidir.
_hits: dict = {}

app = FastAPI(title="Hayat Hikâyen", docs_url=None, redoc_url=None, openapi_url=None)


class ChapterIn(BaseModel):
    question: Literal[tuple(chapter.QUESTIONS)]
    memory: str = Field(min_length=60, max_length=2000)


@app.middleware("http")
async def only_own_files(request: Request, call_next):
    """Tarayıcı yalnızca bu sitenin dosyalarını çalıştırsın: dış betik, izleyici ve yazı tipi yok."""
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


def ai_enabled() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def limit(ip: str) -> None:
    now = time.time()
    for key in list(_hits):
        _hits[key] = [t for t in _hits[key] if now - t < 3600]
        if not _hits[key]:
            del _hits[key]
    if len(_hits.get(ip, [])) >= HOURLY_LIMIT or sum(map(len, _hits.values())) >= HOURLY_TOTAL:
        raise HTTPException(429, "Bu saatlik deneme hakkı doldu. Sonra tekrar gel.")
    _hits.setdefault(ip, []).append(now)


@app.get(BASE + "/api/config")
def config():
    return {"ai": ai_enabled(), "code_required": bool(os.environ.get("DEMO_CODE")), "questions": chapter.QUESTIONS}


@app.post(BASE + "/api/chapter")
def write_chapter(body: ChapterIn, request: Request, x_demo_code: str = Header(default="")):
    if not ai_enabled():
        raise HTTPException(503, "Bu bölüm kapalı: sitede API anahtarı tanımlı değil.")
    code = os.environ.get("DEMO_CODE")
    if code and not hmac.compare_digest(unquote(x_demo_code).encode(), code.encode()):
        raise HTTPException(401, "Demo kodu yanlış.")
    limit(request.headers.get("x-real-ip") or (request.client.host if request.client else "?"))
    try:
        return chapter.write(body.question, body.memory)
    except chapter.ChapterError as e:
        raise HTTPException(502, str(e)) from e


@app.get("/")
@app.get(BASE)
@app.get(BASE + "/")
def home():
    return FileResponse(WEB / "index.html")


app.mount(BASE + "/static", StaticFiles(directory=WEB), name="static")
