# Label Studio Editor Separation

This project uses the recommended migration strategy from
`C:\suliang\AIGC\Label-Studio-zh\AGENTS.md`: keep the annotation editor as the
separated frontend surface and provide a minimal Label Studio-compatible API
adapter around it.

## What Was Separated

- `public/editor/` contains the standalone Label Studio editor bundle built from
  `C:\suliang\AIGC\Label-Studio-zh\web\libs\editor`.
- `src/` is the React host application. It chooses examples, mounts
  `new window.LabelStudio(...)`, and binds `submitAnnotation` /
  `updateAnnotation` events to the adapter API.
- `server/server.js` is the minimal API adapter. It intentionally implements
  only the routes needed for a small annotation loop.

## Build Source Editor

The editor bundle must be built in standalone mode. A normal app build produces
the Label Studio shell instead of exposing the embeddable `window.LabelStudio`
constructor.

```powershell
cd C:\suliang\AIGC\Label-Studio-zh\web
$env:MODE='standalone'
$env:NODE_ENV='production'
yarn nx run editor:build:production
```

Copy `dist/libs/editor/*` into this project's `public/editor/`.

## Compatible API Surface

- `GET /api/examples`
- `GET /api/projects/:projectId`
- `GET /api/projects/:projectId/tasks`
- `GET /api/projects/:projectId/tasks/next`
- `GET /api/tasks/:taskId`
- `POST /api/tasks/:taskId/annotations`
- `PATCH /api/annotations/:annotationId`
- `DELETE /api/annotations/:annotationId`

The data shape mirrors the editor-facing subset of Label Studio:

- task: `{ id, data, annotations, predictions, drafts }`
- annotation: `{ id, task, project, result, lead_time, was_cancelled, ground_truth, completed_by }`
- project: `{ id, title, label_config }`

`annotation.serializeAnnotation()` returns the raw Label Studio `result` array.
The React adapter wraps that array into `{ result, lead_time, ... }` before
calling the API.

## Run

```powershell
npm install
npm start
```

For frontend + backend development:

```powershell
npm run dev
```

Open `http://localhost:5174`.

The demo uses the OCR template recorded in `.omx/notepad.md` and persists
annotation results to `data/db.json`.
