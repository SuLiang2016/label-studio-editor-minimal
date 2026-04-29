# 项目说明与维护约束

本项目位于 `C:\suliang\AIGC\label-studio-other`，目标是把
`C:\suliang\AIGC\Label-Studio-zh` 中的 Label Studio 编辑器能力分离出来，
放进一个当前目录可独立运行的 React 工程里，并配套一个最小后端 API，形成
“能打开、能标注、能提交、能保存”的最小闭环。

## 来龙去脉

用户最初希望读取并沉淀 Label Studio OCR 模板重点：

- 来源页面：`https://www.aidoczh.com/labelstudio/templates/optical_character_recognition.html`
- 已记录到 `.omx/notepad.md`
- 当前 OCR 示例使用该模板思路：图片区域框选、文字/手写标签、逐区域文本转写

随后用户明确要求参考
`C:\suliang\AIGC\Label-Studio-zh\AGENTS.md` 中的分离方案，采用推荐策略：

> 优先采用“编辑器 + 最小 Label Studio 兼容 API 适配层”的迁移策略。

因此当前项目不是完整迁移 Label Studio，而是只迁移最小标注编辑器表面。

## 当前架构

- `public/editor/`：从 `Label-Studio-zh\web\libs\editor` 构建并复制过来的
  standalone 编辑器产物。
- `src/`：React + Vite 宿主工程，负责示例选择、编辑器挂载、状态展示和最近保存结果展示。
- `src/components/LabelStudioEditor.jsx`：核心适配层，调用
  `new window.LabelStudio(...)`，绑定提交和更新事件。
- `src/lib/labelStudioRuntime.js`：动态加载 `public/editor/main.css` 和
  `public/editor/main.js`，并补齐编辑器运行需要的宿主环境。
- `server/server.js`：无额外框架的 Node HTTP 后端，提供最小 Label Studio 兼容 API。
- `data/db.json`：本地 JSON 数据库，存项目、任务和标注结果。
- `public/samples/`：示例图片资源。
- `docs/editor-separation.md`：分离过程、API 面和关键坑位说明。

## 运行方式

安装依赖：

```powershell
npm install
```

同时启动前后端：

```powershell
npm run dev
```

默认地址：

- 前端：`http://localhost:5174`
- 后端：`http://localhost:5173`

单独启动：

```powershell
npm run dev:api
npm run dev:web
```

验证命令：

```powershell
npm run check
npm run build
```

## 示例数据

当前内置三个示例：

- OCR 文字区域转写：图片框选 + 标签 + 逐区域转写。
- 图片分类：整图单选分类。
- 文本情感分类：文本单选分类。

示例项目和任务在 `data/db.json`。运行过程中提交标注会写回该文件。提交链路验证完成后，如需保持干净示例状态，可以把 `annotations` 置回空数组。

## 最小 API 面

当前只实现编辑器最小闭环需要的接口：

- `GET /api/health`
- `GET /api/examples`
- `GET /api/projects/:projectId`
- `GET /api/projects/:projectId/tasks`
- `GET /api/projects/:projectId/tasks/next`
- `GET /api/tasks/:taskId`
- `POST /api/tasks/:taskId/annotations`
- `PATCH /api/annotations/:annotationId`
- `DELETE /api/annotations/:annotationId`

不要把完整 Label Studio 后端能力塞进这里。后续接真实业务后端时，优先替换
`server/server.js` 的路由实现，保持前端挂载适配层稳定。

## 明确不迁移的范围

当前项目不迁移：

- Data Manager
- Django 后端
- 用户权限体系
- 任务锁、队列、审核流
- 导入导出流程
- 复杂项目管理页面
- Label Studio 主应用 Shell

这些内容不属于当前最小工程目标。除非用户明确扩大范围，否则不要引入。

## 编辑器构建注意事项

`public/editor/` 是生成产物，原则上不要手工修改其中的 `main.js`、chunk、map
等文件。需要更新编辑器时，从源项目重新构建。

必须使用 standalone 模式：

```powershell
cd C:\suliang\AIGC\Label-Studio-zh\web
$env:MODE='standalone'
$env:NODE_ENV='production'
yarn nx run editor:build:production
```

然后把：

```text
C:\suliang\AIGC\Label-Studio-zh\web\dist\libs\editor\*
```

复制到：

```text
C:\suliang\AIGC\label-studio-other\public\editor\
```

重要坑位：如果没有设置 `MODE=standalone`，构建出来的是 Label Studio 主应用
启动逻辑，会依赖 `.app-wrapper`、`#main-content` 等宿主节点，不能作为独立
`window.LabelStudio` 编辑器正常嵌入。

## 适配层注意事项

Label Studio 的 `annotation.serializeAnnotation()` 返回的是原始 `result` 数组，
不是 `{ result: [...] }` 对象。当前 `LabelStudioEditor.jsx` 会把结果数组包装成
后端兼容 payload：

```js
{
  result,
  lead_time,
  user_generate
}
```

后端 `server/server.js` 也保留了数组 payload 兼容，避免直接 POST 原始数组时
丢失结果。

如果提交后 `data/db.json` 中的 `result` 为空，优先检查：

- 当前 UI 是否真的选择/创建了标注结果。
- `serializeAnnotation()` 的返回值是否被正确包装。
- 后端 `normalizeAnnotation()` 是否识别了 payload 形态。

## 修改边界

后续维护优先修改这些文件：

- React 宿主交互：`src/App.jsx`、`src/styles.css`
- 编辑器挂载和事件适配：`src/components/LabelStudioEditor.jsx`
- 后端 API 和存储：`server/server.js`、`data/db.json`
- 示例资源：`public/samples/`
- 分离文档：`README.md`、`docs/editor-separation.md`

避免直接修改：

- `public/editor/main.js`
- `public/editor/*.map`
- `public/editor/[0-9]*.js`
- `node_modules/`
- `dist/`

这些应视为构建产物或依赖目录。

## 当前已验证状态

已完成并验证：

- `npm run check` 通过。
- `npm run build` 通过。
- 前端可在 `http://localhost:5174` 打开。
- 后端可在 `http://localhost:5173/api/health` 返回 `{ ok: true }`。
- OCR、图片分类、文本情感分类三个示例均能渲染真实 Label Studio 编辑器。
- 文本情感分类选择 `Neutral` 后提交，后端能保存非空 `result`。
- 浏览器 console 检查无 error、warning。

## 维护原则

- 保持“编辑器 + 最小兼容 API”的边界，不要无意扩成完整 Label Studio。
- 小步修改，改完运行 `npm run check` 和 `npm run build`。
- 涉及真实浏览器行为时，用 Playwright 或浏览器实际验证。
- 任何源编辑器更新，都从 `Label-Studio-zh` 重新 standalone 构建并复制产物。
- 文档变更用中文优先，方便用户直接查看。
