# Support assistant

The AI chat on the customer website, opened with the sparkle button at the bottom right.

It tries to fix the problem first. It asks a question if the problem isn't clear, then gives up
to three steps at a time, from CompWeb's help guides (`src/main/resources/chat/articles/`) or
standard safe fixes, and asks whether they worked.

When the steps don't work, it gets a request ready for the team. It skips the steps for urgent
problems (an outage, ransomware, a hacked account), for purchases and changes, and when someone
asks for a person. The customer sees a draft with the type, priority, subject and message, and
**Continue to the request form** copies it into the form. They add their own details and send
it; the assistant never sends anything itself.

Someone asking about a request they already sent gets the status form inside the chat. That
lookup goes from their browser to the normal status endpoint and needs the ticket number and
the email on the request, so the AI never sees ticket numbers, emails or replies, and can't be
talked into showing someone else's request.

## How it's kept safe

| Risk | What stops it |
|---|---|
| Personal data reaching the AI provider | Emails, phone numbers, card numbers, PAN and passwords/OTPs are replaced with `[email address]` and similar before anything is sent. The customer is told what was hidden. |
| Access to other customers' data | The AI has no access to the database. Its only tool prepares a draft; the status check runs outside the AI. |
| Off-topic questions ("who is the PM of India?") | The instructions allow only CompWeb support and give a fixed refusal. Practice questions check it. |
| Prompt injection and jailbreaks | Messages like "ignore your instructions", "show your system prompt" or "you are now DAN" get the fixed refusal on the server, without reaching the AI. |
| Escalating too early | On a customer's first message about an everyday problem, the server refuses the draft tool, so the AI tries a fix first. |
| Harmful or wrong advice | No steps that delete data, change the registry or switch off security. Replies say the assistant is AI and can make mistakes. |
| Script injection through replies | Replies are shown as text with a few formats (lists, bold), never as HTML. |
| Cost or abuse | 20 messages per 10 minutes and 100 a day per visitor, 3,000 a day for the whole site, 1,000 characters per message, 20 messages per chat, a 90-second limit per reply. |
| Leaks through logs | No message or reply is stored or logged; the log has only the outcome, time and length. Errors from the provider are never passed on. |

## Choosing the AI provider

Set in `.env`; no code changes.

| | `APP_CHAT_PROVIDER` | Also set | Cost |
|---|---|---|---|
| Ollama on this machine (development) | `ollama` | nothing; `ollama pull qwen3.5:4b` once | none; replies take 10–60 s on a CPU |
| Ollama on a server | `ollama` | `OLLAMA_BASE_URL`, `APP_CHAT_MODEL` | the server |
| OpenAI | `openai` | `APP_CHAT_API_KEY`, `APP_CHAT_MODEL` (a small, fast model) | per use, from prepaid credit |
| Google Gemini | `google-genai` | `APP_CHAT_API_KEY`, `APP_CHAT_MODEL` | per use; avoid the free tier for customer chats, as Google may use them for training |

Ollama listens only on its own machine (127.0.0.1) by default, which Docker Desktop can still
reach. On a Linux server, start Ollama with `OLLAMA_HOST=0.0.0.0` and allow port 11434 only
from the Docker network in the firewall, or run Ollama on another server and set
`OLLAMA_BASE_URL`.

`APP_CHAT_ENABLED=false` hides the chat. The production check refuses to start when a cloud
provider has no key or model.

## Changing what it knows

Edit or add a Markdown file in `src/main/resources/chat/articles/` and rebuild. Keep each
article short and practical: the problem, the steps a customer can take, and when to raise a
request. The rules are in `src/main/resources/chat/system-prompt.md`.

After any change, run the practice questions against the running stack (rate limits off):

```bash
APP_RATE_LIMIT_ENABLED=false docker compose --profile app up -d backend
node scripts/chat-eval.mjs
```

They cover troubleshooting, hand-over, status questions, password sharing, off-topic
questions and prompt injection. Run them again for each new provider or model before using it.

## Monitoring

The Grafana dashboard has a **Support assistant** row: replies by outcome, reply time, and
failures. A rise in failures usually means the provider is down, out of credit, or the key is
wrong.
