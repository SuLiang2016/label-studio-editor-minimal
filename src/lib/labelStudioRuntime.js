const editorScripts = ["/editor/main.js"];
let runtimePromise;

function installAppSettings() {
  window.APP_SETTINGS = {
    ...(window.APP_SETTINGS || {}),
    feature_flags: window.APP_SETTINGS?.feature_flags || {},
    feature_flags_default_value: window.APP_SETTINGS?.feature_flags_default_value ?? false,
    user: window.APP_SETTINGS?.user || { id: 1, role: "OW" },
  };
}

function installStaticTemplateShim() {
  if (window.__LS_STATIC_TEMPLATE_SHIM__) return;
  window.__LS_STATIC_TEMPLATE_SHIM__ = true;

  const createEmptyTemplate = (selector) => {
    const template = document.createElement("template");

    template.id = String(selector).replace(/^template#/, "");
    return template;
  };

  const patchQuerySelector = (proto) => {
    const original = proto.querySelector;

    proto.querySelector = function querySelectorWithStaticTemplateShim(selector) {
      const result = original.call(this, selector);

      if (!result && typeof selector === "string" && selector.startsWith("template#")) {
        return createEmptyTemplate(selector);
      }

      return result;
    };
  };

  patchQuerySelector(Document.prototype);
  patchQuerySelector(Element.prototype);
  patchQuerySelector(DocumentFragment.prototype);
}

function installLegacyHostNodes() {
  if (!document.querySelector(".app-wrapper")) {
    const wrapper = document.createElement("div");

    wrapper.className = "app-wrapper";
    wrapper.hidden = true;
    document.body.appendChild(wrapper);
  }

  if (!document.querySelector("#main-content")) {
    const mainContent = document.createElement("div");

    mainContent.id = "main-content";
    mainContent.hidden = true;
    document.body.appendChild(mainContent);
  }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-ls-editor="${src}"]`);

    if (existing?.dataset.loaded === "true") return resolve();
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }

    const script = document.createElement("script");

    script.src = src;
    script.type = "module";
    script.dataset.lsEditor = src;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)));
    document.head.appendChild(script);
  });
}

function loadStylesheet(href) {
  if (document.querySelector(`link[data-ls-editor-style="${href}"]`)) return;

  const link = document.createElement("link");

  link.rel = "stylesheet";
  link.href = href;
  link.dataset.lsEditorStyle = href;
  document.head.appendChild(link);
}

async function waitForLabelStudio() {
  const startedAt = Date.now();

  while (!window.LabelStudio) {
    if (Date.now() - startedAt > 10000) {
      throw new Error("LabelStudio runtime did not expose window.LabelStudio");
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return window.LabelStudio;
}

export function ensureLabelStudioRuntime() {
  if (window.LabelStudio) return Promise.resolve(window.LabelStudio);

  runtimePromise ||= (async () => {
    installAppSettings();
    installStaticTemplateShim();
    installLegacyHostNodes();
    loadStylesheet("/editor/main.css");

    for (const src of editorScripts) {
      await loadScript(src);
    }

    return waitForLabelStudio();
  })();

  return runtimePromise;
}
