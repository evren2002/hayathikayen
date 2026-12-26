# Hayat Hikâyen ("Your Life Story")

Older people in my family love telling stories, but they won't touch an app. They do pick up the phone. So here is the idea: an AI calls them once a week on their landline, chats in Turkish, and writes down what they tell in their own words. When there are enough stories, the family gets a printed book.

**It's a concept.** The page plays one made-up call and shows it turning into a book. Nobody is being called and nothing is for sale.

Try it: [evrendu.vercel.app/hayathikayen](https://evrendu.vercel.app/hayathikayen) (Turkish)

## Who else does this

- [Storii](https://buy.storii.com/pages/faqs) calls people too, in English or Spanish.
- [Storyworth](https://welcome.storyworth.com/) works by email, web or phone and prints a book.
- [Remento](https://www.remento.co/) sends a link and prints a book.
- [Bir Varmış](https://apps.apple.com/tr/app/bir-varm%C4%B1%C5%9F/id6818510057) is Turkish and asks its questions over WhatsApp.

I haven't found one that is both Turkish and phone-first. That's the gap I'm after.

## What I don't know yet

- Will they talk to an AI for ten minutes? I'd try five calls with a grandchild in the room.
- Can it understand a regional accent over a landline? Ten short recordings would tell.
- Does the family want a book, or is the voice enough? Send both and see which one they open.
- Would they trust the caller? Phone scams target older people, so the grandchild introduces the first call.

## How it's built

FastAPI, plain HTML, CSS and JavaScript. Every sentence in the chapter links to the line of the call it came from, and a test checks all of them.

There is also a form that turns your own memory into a chapter with the Claude API. It only shows up when a key is set. `chapter.py` throws a draft away if it adds names, numbers or feelings you didn't write. It compares words, so it can miss a subtle change in meaning.

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt uvicorn pytest httpx
.venv/bin/uvicorn app:app --reload      # http://localhost:8000/hayathikayen
.venv/bin/python -m pytest
```

Built with Claude Code.
