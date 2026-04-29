const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");

const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");
const dataFile = path.join(rootDir, "data", "db.json");
const port = Number(process.env.API_PORT || process.env.PORT || 5173);

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".xml": "application/xml; charset=utf-8",
};

function readDb() {
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(dataFile, `${JSON.stringify(db, null, 2)}\n`, "utf8");
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
  });
  res.end(JSON.stringify(body));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error("Request body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function findProject(db, projectId) {
  return db.projects.find((project) => project.id === projectId);
}

function findTask(db, taskId) {
  return db.tasks.find((task) => task.id === taskId);
}

function annotationsForTask(db, taskId) {
  return db.annotations.filter((annotation) => annotation.task === taskId);
}

function serializeTask(db, task) {
  return {
    ...task,
    annotations: annotationsForTask(db, task.id),
    predictions: task.predictions || [],
    drafts: [],
  };
}

function serializeProjectList(db) {
  return db.projects.map(({ id, title, description, kind }) => ({
    id,
    title,
    description,
    kind,
  }));
}

function nextAnnotationId(db) {
  return db.annotations.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1;
}

function normalizeAnnotation(payload, task, existing) {
  const result = Array.isArray(payload) ? payload : Array.isArray(payload.result) ? payload.result : [];
  const now = new Date().toISOString();

  return {
    id: existing?.id,
    task: task.id,
    project: task.project,
    result,
    lead_time: payload.lead_time ?? payload.leadTime ?? 0,
    was_cancelled: Boolean(payload.was_cancelled || payload.wasCancelled),
    ground_truth: Boolean(payload.ground_truth || payload.groundTruth),
    completed_by: payload.completed_by || payload.completedBy || 1,
    created_at: existing?.created_at || now,
    updated_at: now,
  };
}

async function handleApi(req, res, pathname) {
  const db = readDb();

  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET" && pathname === "/api/examples") {
    return sendJson(res, 200, serializeProjectList(db));
  }

  const projectMatch = pathname.match(/^\/api\/projects\/(\d+)$/);
  if (req.method === "GET" && projectMatch) {
    const project = findProject(db, Number(projectMatch[1]));

    if (!project) return sendError(res, 404, "Project not found");
    return sendJson(res, 200, project);
  }

  const projectTasksMatch = pathname.match(/^\/api\/projects\/(\d+)\/tasks$/);
  if (req.method === "GET" && projectTasksMatch) {
    const projectId = Number(projectTasksMatch[1]);
    const tasks = db.tasks.filter((task) => task.project === projectId).map((task) => serializeTask(db, task));

    return sendJson(res, 200, tasks);
  }

  const nextTaskMatch = pathname.match(/^\/api\/projects\/(\d+)\/tasks\/next$/);
  if (req.method === "GET" && nextTaskMatch) {
    const projectId = Number(nextTaskMatch[1]);
    const task = db.tasks.find((item) => item.project === projectId);

    if (!task) return sendError(res, 404, "No tasks available");
    return sendJson(res, 200, serializeTask(db, task));
  }

  const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
  if (req.method === "GET" && taskMatch) {
    const task = findTask(db, Number(taskMatch[1]));

    if (!task) return sendError(res, 404, "Task not found");
    return sendJson(res, 200, serializeTask(db, task));
  }

  const createMatch = pathname.match(/^\/api\/tasks\/(\d+)\/annotations$/);
  if (req.method === "POST" && createMatch) {
    const task = findTask(db, Number(createMatch[1]));

    if (!task) return sendError(res, 404, "Task not found");

    const body = await readBody(req);
    const annotation = normalizeAnnotation(body, task);

    annotation.id = nextAnnotationId(db);
    db.annotations.push(annotation);
    writeDb(db);

    return sendJson(res, 201, annotation);
  }

  const annotationMatch = pathname.match(/^\/api\/annotations\/(\d+)$/);
  if (annotationMatch) {
    const annotationId = Number(annotationMatch[1]);
    const index = db.annotations.findIndex((annotation) => annotation.id === annotationId);

    if (index < 0) return sendError(res, 404, "Annotation not found");

    if (req.method === "PATCH") {
      const body = await readBody(req);
      const current = db.annotations[index];
      const task = findTask(db, current.task);

      if (!task) return sendError(res, 404, "Task not found");

      const annotation = {
        ...normalizeAnnotation({ ...current, ...body }, task, current),
        id: current.id,
      };

      db.annotations[index] = annotation;
      writeDb(db);
      return sendJson(res, 200, annotation);
    }

    if (req.method === "DELETE") {
      const [removed] = db.annotations.splice(index, 1);

      writeDb(db);
      return sendJson(res, 200, removed);
    }
  }

  return sendError(res, 404, "API route not found");
}

function serveStatic(req, res, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(publicDir, `.${decodeURIComponent(requestedPath)}`);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    return res.end("Not found");
  }

  const ext = path.extname(filePath).toLowerCase();

  res.writeHead(200, {
    "content-type": mimeTypes[ext] || "application/octet-stream",
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      return await handleApi(req, res, url.pathname);
    }
    return serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    return sendError(res, 500, error.message || "Internal server error");
  }
});

server.listen(port, () => {
  console.log(`Label Studio minimal API: http://localhost:${port}`);
});
