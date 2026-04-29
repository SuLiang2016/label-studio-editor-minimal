import { AlertCircle, CheckCircle2, Database, FileImage, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LabelStudioEditor } from "./components/LabelStudioEditor.jsx";
import { api } from "./lib/api.js";

export function App() {
  const [examples, setExamples] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [project, setProject] = useState(null);
  const [task, setTask] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [status, setStatus] = useState({ state: "loading", text: "加载示例" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    api("/api/examples")
      .then((items) => {
        setExamples(items);
        setSelectedProjectId(items[0]?.id ?? null);
      })
      .catch((error) => {
        setStatus({ state: "error", text: error.message });
      });
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;

    setStatus({ state: "loading", text: "加载任务" });
    setProject(null);
    setTask(null);
    setLastResult(null);

    Promise.all([
      api(`/api/projects/${selectedProjectId}`),
      api(`/api/projects/${selectedProjectId}/tasks/next`),
    ])
      .then(([projectData, taskData]) => {
        setProject(projectData);
        setTask(taskData);
        setStatus({ state: "ready", text: "可标注" });
        setReloadKey((value) => value + 1);
      })
      .catch((error) => {
        setStatus({ state: "error", text: error.message });
      });
  }, [selectedProjectId]);

  const selectedExample = useMemo(
    () => examples.find((item) => item.id === selectedProjectId),
    [examples, selectedProjectId],
  );

  const handleSaved = useCallback((annotation) => {
    setLastResult(annotation);
    setStatus({ state: "ready", text: "已保存" });
  }, []);

  const handleStatus = useCallback((nextStatus) => {
    setStatus(nextStatus);
  }, []);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <FileImage size={22} />
          <div>
            <h1>LS Editor Host</h1>
            <p>React + 最小兼容 API</p>
          </div>
        </div>

        <div className="nav-section">
          <div className="section-title">示例项目</div>
          <div className="example-list">
            {examples.map((example) => (
              <button
                className={example.id === selectedProjectId ? "example-item is-active" : "example-item"}
                key={example.id}
                onClick={() => setSelectedProjectId(example.id)}
                type="button"
              >
                <span>{example.title}</span>
                <small>{example.kind}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="nav-section">
          <div className="section-title">接口状态</div>
          <div className={`status-pill is-${status.state}`}>
            {status.state === "loading" && <Loader2 size={15} className="spin" />}
            {status.state === "ready" && <CheckCircle2 size={15} />}
            {status.state === "error" && <AlertCircle size={15} />}
            <span>{status.text}</span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h2>{selectedExample?.title ?? "加载中"}</h2>
            <p>{selectedExample?.description ?? "正在读取示例项目"}</p>
          </div>
          <button className="icon-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>
            <RefreshCw size={17} />
            <span>重载编辑器</span>
          </button>
        </header>

        <div className="workbench">
          <section className="editor-panel">
            {project && task ? (
              <LabelStudioEditor
                key={`${project.id}:${task.id}:${reloadKey}`}
                project={project}
                task={task}
                onSaved={handleSaved}
                onStatus={handleStatus}
              />
            ) : (
              <div className="loading-state">
                <Loader2 className="spin" size={24} />
                <span>加载编辑器数据</span>
              </div>
            )}
          </section>

          <aside className="result-panel">
            <div className="result-header">
              <Database size={17} />
              <h3>最近保存结果</h3>
            </div>
            <pre>{lastResult ? JSON.stringify(lastResult, null, 2) : "尚未提交标注"}</pre>
          </aside>
        </div>
      </main>
    </div>
  );
}
