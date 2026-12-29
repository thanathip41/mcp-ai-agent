# AI Agent Chat Application

An AI-powered chat application integrated with **Model Context Protocol (MCP)** tools, allowing the AI agent to interact with external capabilities, retrieve knowledge, query databases, and process various types of files.

## Features

- **AI Chat** – Chat with an AI assistant using OpenAI-compatible APIs.
- **MCP Integration** – Allows the AI agent to discover and use available MCP tools.
- **Database Assistant** – Query databases, inspect tables, and analyze database information.
- **Knowledge Assistant** – Search, retrieve, and read internal knowledge documents.
- **OCR Assistant** – Extract text from images and documents using Optical Character Recognition.
- **HTTP Assistant** – Make HTTP requests to external APIs and web services.
- **Media Analysis Assistant** – Analyze uploaded images and other supported media files.
- **Excel Assistant** – Generate and export Excel spreadsheets.
- **PDF Assistant** – Generate and process PDF documents.
- **Tool Calling** – The AI agent can automatically select and execute relevant tools based on user requests.
- **Configurable Agent** – Control the maximum number of tool execution iterations.

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy the example environment file:

```bash
cp env.example .env
```

Configure your `.env` file:

```env
NODE_ENV=development
PORT=8000

# API Authentication
API_BEARER_TOKEN=replace-with-long-random-token
MCP_BEARER_TOKEN=replace-with-a-different-long-random-token

# Prompt Configuration
PROMPT_LANGUAGE=en

# AI Provider (Google Gemini - Free)
# Get your free API key at: https://aistudio.google.com
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
AI_MODEL=gemini-3.5-flash-lite
AI_API_KEY=your-google-ai-api-key

# Agent Configuration
AGENT_MAX_TOOL_ITERATIONS=6

# Knowledge Management
KM_DIRECTORY=km

# Database Configuration
DB_DRIVER=sqlite
DB_DATABASE=sqlite.db
```

### 3. Configure Your AI Provider

Set your AI provider credentials:

| Variable | Description |
|---|---|
| `AI_BASE_URL` | OpenAI-compatible API endpoint |
| `AI_MODEL` | AI model identifier |
| `AI_API_KEY` | Your AI provider API key |

The selected model must support tool calling to use MCP tools effectively. Image analysis also requires a vision-capable model or a separately configured image analysis tool.

### 4. Start the Application

Run your application using its configured start command.

Open:

```text
http://localhost:8000
```

### 5. Login

Use the default credentials:

| Field | Value |
|---|---|
| Username | `root` |
| Password | `root` |

### 6. Test Your AI Agent

Try the following prompts to test its capabilities:

| Feature | Example Prompt |
|---|---|
| General Chat | Hello! What can you do? |
| OCR | Extract all text from this image. |
| Knowledge Management | Search the knowledge base for the company leave policy. |
| Read Knowledge | Read the full contents of the leave policy document. |
| Database | Show me the available database tables. |
| Database Query | Analyze the user data in the database. |
| Image Analysis | Analyze this image and describe its contents. |
| MCP Tools | What tools are available to you? |

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Application environment |
| `PORT` | `8000` | Application port |
| `API_BEARER_TOKEN` | - | API authentication token |
| `MCP_BEARER_TOKEN` | - | MCP authentication token |
| `PROMPT_LANGUAGE` | `en` | AI prompt language |
| `AI_BASE_URL` | - | AI API endpoint |
| `AI_MODEL` | - | AI model name |
| `AI_API_KEY` | - | AI API key |
| `AGENT_MAX_TOOL_ITERATIONS` | `10` | Maximum tool execution iterations |
| `KM_DIRECTORY` | `km` | Knowledge base directory |
| `DB_DRIVER` | `sqlite` | Database driver |
| `DB_DATABASE` | `sqlite.db` | Database file or name |

## Requirements

- Node.js
- npm
- OpenAI-compatible AI API
- A model supporting tool calling
- Vision-capable model or image analysis integration for image understanding

## Security

- Never commit `.env` to version control.
- Use strong, unique authentication tokens.
- Keep your AI API key private.
- Use read-only database permissions where possible.
- Change default login credentials before production deployment.
