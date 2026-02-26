# 🤖 Multi-Tool AI Agent

A full-stack AI assistant application powered by **LangChain** and **OpenAI GPT**. The agent autonomously selects and uses multiple tools to answer user queries — streaming its reasoning process live to the browser via WebSockets.

---

## ✨ Features

| Tool | Description |
|------|-------------|
| 🔍 **Web Search** | Real-time Google search via SerpAPI |
| 🧮 **Calculator** | Evaluates mathematical expressions |
| 📄 **RAG (PDF Q&A)** | Upload PDFs and ask questions — powered by ChromaDB vector search |
| 🎨 **DALL-E Image Generation** | Generate images from natural language prompts using DALL-E 3 |

**Additional capabilities:**
- 🧠 **Conversation Memory** — the agent remembers previous messages within a session
- ⚡ **Live Streaming** — agent reasoning and tool calls are streamed token by token via WebSocket
- 📂 **Multi-PDF Support** — upload and query multiple PDFs in a single session
- 🔒 **Session Isolation** — each WebSocket connection has its own memory and vector store

---

## 🏗️ Architecture

```
┌─────────────────────────────────┐
│         Next.js Frontend        │
│  (React, TypeScript, Tailwind)  │
│                                 │
│  ┌──────────┐  ┌─────────────┐  │
│  │ Chat UI  │  │ PDF Upload  │  │
│  └────┬─────┘  └──────┬──────┘  │
│       │ WebSocket      │ HTTP    │
└───────┼───────────────┼─────────┘
        │               │
┌───────▼───────────────▼─────────┐
│        FastAPI Backend          │
│                                 │
│  ┌──────────────────────────┐   │
│  │     LangChain Agent      │   │
│  │  (GPT-3.5 / astream_events) │ │
│  └────┬────────┬────────────┘   │
│       │        │                │
│  ┌────▼──┐ ┌───▼───┐ ┌──────┐  │
│  │ RAG   │ │Search │ │DALL-E│  │
│  │Chroma │ │Serp   │ │ v3   │  │
│  └───────┘ └───────┘ └──────┘  │
└─────────────────────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- [OpenAI API Key](https://platform.openai.com/api-keys)
- [SerpAPI Key](https://serpapi.com/dashboard) *(for web search)*

---

### 1. Clone the Repository

```bash
git clone https://github.com/ismetcelenler/multi-tool-agent.git
cd multi-tool-agent
```

---

### 2. Backend Setup

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate        # macOS/Linux
# venv\Scripts\activate         # Windows

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and add your API keys
```

**`.env` file:**
```env
OPENAI_API_KEY=sk-your-openai-api-key-here
SERPAPI_API_KEY=your-serpapi-api-key-here
```

**Start the backend:**
```bash
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.  
Interactive docs: `http://localhost:8000/docs`

---

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```

The frontend will be available at `http://localhost:3000`.

---

## 📡 API Reference

### WebSocket — `/ws`

Connect to receive real-time agent responses.

**Send:**
```json
{ "message": "What is the weather in Istanbul?" }
```

**Receive message types:**
```json
{ "type": "log",     "content": "🧠 Thinking..." }
{ "type": "tool",    "content": "🔧 Using: google_search" }
{ "type": "answer",  "content": "The final answer..." }
{ "type": "error",   "content": "Something went wrong" }
{ "type": "session_id", "content": "your-session-uuid" }
```

**Special Commands:**
```json
{ "message": "/clear" }   // Clears conversation history
```

---

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Health check |
| `GET` | `/health` | Service status |
| `POST` | `/upload-pdf` | Upload a PDF file |
| `GET` | `/pdf-status` | Check loaded PDF status |
| `DELETE` | `/clear-pdf` | Remove loaded PDF from session |

#### Upload a PDF

```bash
curl -X POST "http://localhost:8000/upload-pdf?session_id=YOUR_SESSION_ID" \
  -F "file=@document.pdf"
```

---

## 🛠️ Tech Stack

### Backend
- **[FastAPI](https://fastapi.tiangolo.com/)** — async REST + WebSocket server
- **[LangChain](https://www.langchain.com/)** — agent framework and tool orchestration
- **[OpenAI GPT-3.5 Turbo](https://platform.openai.com/)** — language model
- **[ChromaDB](https://www.trychroma.com/)** — local vector database for RAG
- **[SerpAPI](https://serpapi.com/)** — Google search integration
- **[DALL-E 3](https://openai.com/dall-e-3)** — image generation

### Frontend
- **[Next.js 14](https://nextjs.org/)** — React framework
- **[TypeScript](https://www.typescriptlang.org/)** — type-safe development
- **[Tailwind CSS](https://tailwindcss.com/)** — utility-first styling
- **WebSocket API** — real-time bidirectional communication

---

## 📁 Project Structure

```
multi-tool-agent/
├── backend/
│   ├── main.py              # FastAPI app, WebSocket & REST endpoints
│   ├── agent.py             # LangChain agent with streaming
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variable template
│   └── tools/
│       ├── __init__.py      # Tool registry
│       ├── calculator.py    # Math evaluation tool
│       ├── search.py        # SerpAPI web search tool
│       ├── dalle.py         # DALL-E image generation tool
│       └── rag.py           # ChromaDB RAG tool
├── frontend/
│   ├── app/
│   │   ├── page.tsx         # Main chat page
│   │   ├── layout.tsx       # Root layout
│   │   └── globals.css      # Global styles
│   ├── components/
│   │   ├── ChatMessage.tsx  # Message rendering with markdown
│   │   ├── MessageInput.tsx # Input box with PDF upload
│   │   ├── MessageList.tsx  # Scrollable message list
│   │   ├── PdfUploader.tsx  # PDF drag-and-drop uploader
│   │   └── SpaceBackground.tsx
│   ├── hooks/
│   │   └── useWebSocket.ts  # WebSocket connection hook
│   └── lib/
│       └── types.ts         # TypeScript type definitions
└── README.md
```

---

## 💡 Usage Examples

**Web Search:**
> "What happened in the tech news today?"

**Calculator:**
> "What is the square root of 1764 divided by 3?"

**RAG — PDF Q&A:**
> *(Upload a PDF first, then ask)*
> "Summarize the main points of this document."
> "What does the paper say about neural networks?"

**Image Generation:**
> "Generate an image of a futuristic city at night with neon lights."

**Multi-turn conversation:**
> "Who is Elon Musk?" → "What companies does he run?" → "How much is Tesla worth today?"

---

## 🔐 Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | ✅ | OpenAI API key (GPT + DALL-E + Embeddings) |
| `SERPAPI_API_KEY` | ⚠️ Optional | SerpAPI key for Google Search |

> Without `SERPAPI_API_KEY`, the web search tool will be disabled but all other tools will still work.

---

## 📄 License

MIT License — feel free to use, modify, and distribute.
