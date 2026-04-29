# Label Studio Editor Minimal React Host

当前目录是一个最小可运行工程，用于承载从
`C:\suliang\AIGC\Label-Studio-zh\web\libs\editor` 分离出来的 Label Studio
编辑器。

## 目标

- 前端是 React + Vite 工程。
- 编辑器作为独立产物放在 `public/editor/`。
- React 宿主负责示例选择、编辑器挂载、提交结果展示。
- 后端提供最小 Label Studio 兼容 API，支持任务读取和标注保存。

## 运行

```powershell
npm install
npm run dev
```

默认地址：

- React 前端：http://localhost:5174
- API 后端：http://localhost:5173

## 示例

- OCR 文字区域转写
- 图片分类
- 文本情感分类

示例数据在 `data/db.json`，示例图片在 `public/samples/`。

## 关键目录

- `src/`：React 宿主工程。
- `src/components/LabelStudioEditor.jsx`：编辑器挂载和提交事件适配。
- `src/lib/labelStudioRuntime.js`：加载分离后的 standalone 编辑器 bundle。
- `server/server.js`：最小兼容 API。
- `public/editor/`：从 Label Studio 源仓库分离出来的编辑器构建产物。
- `data/db.json`：项目、任务、标注结果的本地 JSON 存储。

## API

- `GET /api/health`
- `GET /api/examples`
- `GET /api/projects/:projectId`
- `GET /api/projects/:projectId/tasks`
- `GET /api/projects/:projectId/tasks/next`
- `GET /api/tasks/:taskId`
- `POST /api/tasks/:taskId/annotations`
- `PATCH /api/annotations/:annotationId`
- `DELETE /api/annotations/:annotationId`

## 编辑器迁移边界

当前采用“编辑器 + 最小 Label Studio 兼容 API 适配层”的迁移策略：

- 不迁移 Data Manager。
- 不迁移 Django 后端。
- 不迁移项目权限、任务锁、审核流、复杂队列和导入导出。
- 只保留最小标注闭环：加载项目配置、加载任务、渲染编辑器、提交/更新标注。

后续如果要接入真实业务后端，优先替换 `server/server.js` 的路由实现，不需要改动
`LabelStudioEditor.jsx` 的编辑器挂载逻辑。
