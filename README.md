# Story Builder

A modular application that transforms freeform story input into conflict-embedded Markdown files, enabling writers to build stories step by step and edit repo-ready outputs.

## Features

- **Hybrid Workflow**: Choose between Quick Start (generate all files at once) or Step-by-Step (one file at a time)
- **Conflict-First Philosophy**: Every generated file includes mandatory conflict fields
- **Markdown Editor**: Preview and edit generated files with a built-in Markdown editor
- **File Management**: Save files to the `/story/` directory structure

## Project Structure

```
CodingaStory/
├── story/                    # Generated files (user-editable)
│   ├── idea.md
│   ├── characters.md
│   ├── world.md
│   ├── beats.md
│   ├── scenes.md
│   ├── dialogue.md
│   └── screenplay.md
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── api.js
│   └── package.json
├── backend/                  # Node.js/Express API
│   ├── templates/           # Markdown templates
│   ├── routes/              # API routes
│   ├── services/            # Business logic
│   └── server.js
└── README.md
```

## Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Quick Start (Recommended)

Everything runs from a single server on port 3001:

**Option A: From Root Directory (Easiest)**
```bash
# Install all dependencies
npm run install:all

# Start development server
npm run dev
```

**Option B: From Backend Directory**
```bash
# Install dependencies (if not already done)
cd backend
npm install
cd ../frontend
npm install

# Start development server
cd backend
npm run dev
```

**Option C: Using Batch File (Windows)**
```bash
# Double-click or run:
start-dev.bat
```

This will:
- ✅ Build the frontend and watch for changes (auto-rebuild)
- ✅ Start the backend server with auto-reload (nodemon)
- ✅ Serve both API and frontend from `http://localhost:3001`

**Access the app:**
- Frontend: `http://localhost:3001`
- API: `http://localhost:3001/api`
- Health Check: `http://localhost:3001/api/health`

### Production Build

For production, build the frontend first, then start the server:

```bash
cd backend
npm run build-frontend
npm start
```

### Development Workflow

The consolidated setup uses:
- **Concurrently**: Runs frontend build watch and backend server simultaneously
- **Nodemon**: Auto-reloads backend on file changes
- **Vite Build Watch**: Auto-rebuilds frontend on file changes
- **Single Port**: Everything on port 3001 (no CORS issues, simpler ngrok setup)

**Note:** The frontend uses full page reload (not HMR) since it's served as static files. Rebuilds are fast enough that this is not an issue.

### Legacy Setup (Separate Servers - Not Recommended)

If you need to run frontend and backend separately (for debugging):

**Backend:**
```bash
cd backend
npm install
npm start  # Runs on port 3001
```

**Frontend (separate terminal):**
```bash
cd frontend
npm install
npm run dev  # Runs on port 3000, proxies /api to 3001
```

This requires managing two processes and two ports. The consolidated approach is recommended.

## Usage

1. **Choose Mode**: Select "Quick Start" to generate all files at once, or "Step-by-Step" to generate one file at a time.

2. **Enter Input**: 
   - In Quick Start mode: Enter your complete story idea, characters, world, and other details
   - In Step-by-Step mode: Select a file type, then enter relevant information

3. **Generate**: Click "Generate All Files" (Quick Start) or "Generate File" (Step-by-Step)

4. **Edit**: Review the generated Markdown, edit as needed in the editor

5. **Save**: Click "Save" to write the file to the `/story/` directory

6. **Regenerate**: Use "Regenerate" to update a file with new input

## Conflict Fields

Every file type includes a mandatory conflict field:

- **idea.md** → Core Conflict
- **characters.md** → Conflict Hooks
- **world.md** → Systemic Conflicts
- **beats.md** → Conflict Driver (per act)
- **scenes.md** → Conflict/Obstacle
- **dialogue.md** → Conflict Beat
- **screenplay.md** → Conflict Beat

## API Endpoints

### Generate Files

- `POST /api/generate/single` - Generate one file type
  ```json
  {
    "fileType": "idea",
    "input": "your freeform text"
  }
  ```

- `POST /api/generate/all` - Generate all 7 files
  ```json
  {
    "input": "your freeform text"
  }
  ```

### File Management

- `POST /api/files/save` - Save a file
  ```json
  {
    "filename": "idea.md",
    "content": "markdown content"
  }
  ```

- `GET /api/files` - List all files
- `GET /api/files/:filename` - Read a specific file

## Development Notes

### AI Integration

**IMPORTANT:** To generate actual story content (not placeholders), you need to configure an AI API key.

#### Quick Setup

1. **Create** `backend/.env` file:
   ```bash
   cd backend
   cp .env.example .env
   ```

2. **Add your API key** (choose one):

   **OpenAI:**
   ```env
   OPENAI_API_KEY=sk-your-key-here
   AI_API_TYPE=openai
   ```

   **Anthropic (Claude):**
   ```env
   ANTHROPIC_API_KEY=sk-ant-your-key-here
   AI_API_TYPE=anthropic
   ```

3. **Restart the server**

#### What the AI Does

Once configured, the AI will:
- ✅ **Extrapolate** from minimal input - if you say "detective story", it creates characters, world, structure
- ✅ **Fill ALL fields** - no placeholders, everything gets generated
- ✅ **Maintain continuity** - uses context from previous files
- ✅ **Generate complete content** - characters, world-building, beats, scenes, dialogue, screenplay

#### Example

**Input:** "A detective in 1920s Chicago investigates murders"

**Output:** Complete story with:
- Named characters with motivations, fears, secrets
- Detailed world-building (1920s Chicago atmosphere, rules, conflicts)
- Three-act story structure with beats
- Scene breakdowns
- Dialogue drafts
- Screenplay format

All fields filled in, ready to edit!

### Customization

- Templates can be modified in `backend/templates/`
- Conflict reminders can be updated in `frontend/src/components/InputBox.jsx`
- Styling can be customized in `frontend/src/App.css`

## Workflow

See the included workflow documentation:
- `README.md` - This file
- `requirements.md` - Requirements tracker
- `tasks.md` - Task notes
- `planning.md` - Product requirements document

## License

ISC

