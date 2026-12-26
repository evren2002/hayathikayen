# Hayat Hikâyen ("Your Life Story")

A concept prototype: an AI companion calls an elder on an ordinary phone, chats in Turkish about their life, and turns each conversation into a chapter of a printed book. The page is in Turkish. **No calls are made and nothing is for sale.** The elder and her story are fictional.

## Problem

Tools that ask an elder to open a link or an app leave many elders out. In 2025, 53.2% of people aged 65-74 in Türkiye used the internet ([TurkStat via DHA](https://www.dha.com.tr/gundem/tuik-yasli-nufus-5-yilda-yuzde-20-5-artti-2835048)), so nearly half did not. A ringing phone asks nothing new of them.

## What the prototype shows

- One scroll-driven scene: a phone rings, the voice becomes a line of light, the spoken words rearrange themselves into a chapter, and the chapter folds into a book. It plays, pauses, skips and rewinds.
- Every chapter sentence links to the line of the call it came from. A test checks all 22.
- An optional "try it" form uses the Claude API. Without a key it says it is closed and fakes nothing.
- Consent, deletion and scam-safety rules, written as design decisions.

## Alternatives

| Product | How stories are collected |
|---|---|
| [Storii](https://buy.storii.com/pages/faqs) | Phone calls; outgoing calls in English or Spanish |
| [Storyworth](https://welcome.storyworth.com/) | Email, web or phone; printed book |
| [Remento](https://www.remento.co/) | Email or text link; $99 book with QR codes |
| [Bir Varmış](https://apps.apple.com/tr/app/bir-varm%C4%B1%C5%9F/id6818510057) | Turkish; questions sent over WhatsApp; printed book |

This idea is not the first. The bet is Turkish and phone-first together. Checked on 26 December 2026; the search was not exhaustive.

## Risks and cheapest tests

| Unknown | Cheapest test |
|---|---|
| Will elders talk to an AI for ten minutes? | Five calls with the grandchild in the room |
| Is transcription good enough on landline audio and regional accents? | Ten consented recordings against hand-written transcripts |
| Do families want a book, or is audio enough? | Send both from one call, see which gets opened |

Also open: caller ID can be spoofed, voice recording needs a review under Turkish data protection law, and unit cost is not estimated.

## How it is built

FastAPI and plain HTML, CSS and JavaScript. No front-end framework, build step, trackers or outside files.

| File | Job |
|---|---|
| `web/index.html` | All text, readable without JavaScript |
| `web/scene.js` | Turns scroll position into the scene |
| `web/words.js` | Moves each spoken word to its place in the chapter |
| `web/source.js` | Sentence-to-call links |
| `chapter.py` | Prompt, structured output, source check |

`chapter.py` rejects a draft if a quote is not in the visitor's text, or if a sentence adds numbers, names, listed feeling words or mostly new wording. This is a word-level check and can miss a subtle change in meaning.

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt uvicorn pytest httpx
.venv/bin/uvicorn app:app --reload      # http://localhost:8000/hayathikayen
.venv/bin/python -m pytest
```

Built with Claude Code.
