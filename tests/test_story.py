"""Örnek hikâye: her bölüm cümlesi gerçek bir telefon satırına dayanmalı. Sitedeki canlı denetimin aynısından geçer."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import chapter

HTML = (ROOT / "web/index.html").read_text()


class Story(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lines, self.chapter, self.book = {}, [], ""
        self.li = self.into = None
        self.in_book = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "li" and re.fullmatch(r"s\d+", a.get("id") or ""):
            self.li = int(a["id"][1:])
            self.lines[self.li] = {"who": a["data-who"], "text": ""}
        if tag == "p":
            self.into = "line" if a.get("class") == "line" else "book" if self.in_book else None
        if tag == "span" and a.get("class") == "cum":
            self.chapter.append({"from": int(a["data-from"]), "quote": a["data-quote"], "text": ""})
            self.into = "chapter"
        if tag == "div" and "page left" in (a.get("class") or ""):
            self.in_book = True

    def handle_endtag(self, tag):
        if tag == "p" or (tag == "span" and self.into == "chapter"):
            self.into = None

    def handle_data(self, data):
        if self.into == "line":
            self.lines[self.li]["text"] += data
        elif self.into == "chapter":
            self.chapter[-1]["text"] += data
        elif self.into == "book":
            self.book += data + " "


STORY = Story()
STORY.feed(HTML)


def test_story_is_there():
    assert len(STORY.lines) == 24 and len(STORY.chapter) == 22


@pytest.mark.parametrize("s", STORY.chapter, ids=lambda s: s["text"][:30])
def test_every_sentence_comes_from_the_call(s):
    line = STORY.lines[s["from"]]
    assert line["who"] == "n"
    assert s["quote"] in line["text"]
    # Cevap, sorudaki kelimeyi taşıyabilir: "Derdi neymiş?" "Bendim!" Panelde de soru cevapla birlikte görünür.
    question = STORY.lines[s["from"] - 1]["text"]
    assert chapter.problem(s["text"], question + " " + s["quote"]) is None


def test_book_repeats_the_chapter_exactly():
    book = " ".join(STORY.book.split())
    assert " ".join(s["text"] for s in STORY.chapter) in book


def test_page_has_no_outside_or_inline_code():
    assert not re.search(r"<script(?![^>]*src=\"/hayathikayen/)", HTML)
    assert not re.search(r"\sstyle=|\son[a-z]+=|<iframe", HTML)
    for url in re.findall(r"(?:src|<link[^>]*href)=\"([^\"]+)", HTML):
        assert url.startswith("/hayathikayen/static/")
