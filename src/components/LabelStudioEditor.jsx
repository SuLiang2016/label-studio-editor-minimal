import { useEffect, useRef } from "react";
import { api } from "../lib/api.js";
import { ensureLabelStudioRuntime } from "../lib/labelStudioRuntime.js";

const user = {
  id: 1,
  first_name: "Demo",
  last_name: "User",
  username: "demo",
  email: "demo@example.local",
  initials: "DU",
};

function serializeAnnotation(entity) {
  const buildPayload = (result) => ({
    id: entity?.pk ?? entity?.id,
    result: Array.isArray(result) ? result : [],
    lead_time: entity?.leadTime ?? entity?.lead_time ?? 0,
    user_generate: Boolean(entity?.userGenerate),
  });

  if (typeof entity?.serializeAnnotation === "function") {
    const serialized = entity.serializeAnnotation();

    if (Array.isArray(serialized)) return buildPayload(serialized);
    if (serialized && typeof serialized === "object") {
      return {
        ...buildPayload(serialized.result),
        ...serialized,
        result: Array.isArray(serialized.result) ? serialized.result : [],
      };
    }
  }

  if (typeof entity?.toJSON === "function") {
    const serialized = entity.toJSON();

    if (Array.isArray(serialized)) return buildPayload(serialized);
    if (serialized && typeof serialized === "object") {
      return {
        ...buildPayload(serialized.result),
        ...serialized,
        result: Array.isArray(serialized.result) ? serialized.result : [],
      };
    }
  }

  return buildPayload([]);
}

export function LabelStudioEditor({ project, task, onSaved, onStatus }) {
  const rootRef = useRef(null);
  const instanceRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function mountEditor() {
      onStatus({ state: "loading", text: "加载编辑器" });
      const LabelStudio = await ensureLabelStudioRuntime();

      if (cancelled || !rootRef.current) return;

      rootRef.current.innerHTML = "";
      window.__CURRENT_TASK_ID__ = task.id;

      const editor = new LabelStudio(rootRef.current, {
        config: project.label_config,
        description: project.title,
        task,
        user,
        users: [user],
        instanceOptions: {
          reactVersion: "v18",
        },
        interfaces: [
          "panel",
          "submit",
          "update",
          "controls",
          "infobar",
          "topbar",
          "side-column",
          "annotations:tabs",
          "annotations:current",
          "annotations:add-new",
          "annotations:delete",
          "annotations:view-all",
        ],
        onSubmitAnnotation: async (_store, entity) => {
          const payload = serializeAnnotation(entity);
          const annotation = await api(`/api/tasks/${task.id}/annotations`, {
            method: "POST",
            body: JSON.stringify(payload),
          });

          onSaved(annotation);
          return annotation;
        },
        onUpdateAnnotation: async (_store, entity) => {
          const payload = serializeAnnotation(entity);
          const annotationId = payload.id || entity.pk || entity.id;
          const endpoint = annotationId ? `/api/annotations/${annotationId}` : `/api/tasks/${task.id}/annotations`;
          const method = annotationId ? "PATCH" : "POST";
          const annotation = await api(endpoint, {
            method,
            body: JSON.stringify(payload),
          });

          onSaved(annotation);
          return annotation;
        },
      });

      instanceRef.current = editor;
      editor.on("storageInitialized", (store) => {
        if (store.annotationStore.annotations.length === 0) {
          const annotation = store.annotationStore.createAnnotation({ userGenerate: true });

          store.annotationStore.selectAnnotation(annotation.id);
        }
        onStatus({ state: "ready", text: "可标注" });
      });
      editor.on("regionFinishedDrawing", () => onStatus({ state: "ready", text: "区域已创建" }));
    }

    mountEditor().catch((error) => {
      console.error(error);
      onStatus({ state: "error", text: error.message });
    });

    return () => {
      cancelled = true;
      instanceRef.current?.destroy?.();
      instanceRef.current = null;
      if (rootRef.current) rootRef.current.innerHTML = "";
    };
  }, [project, task, onSaved, onStatus]);

  return <div className="label-studio-root" ref={rootRef} />;
}
