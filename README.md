# project-test

构建了两个应用：

- `apps/backend`：TypeScript 简易后端（原生 `http` + `ws` + `sqlite3`）
  - WebSocket: `ws://localhost:3000/ws`
  - API:
    - `GET /api/health`
    - `GET /api/messages`
    - `POST /api/messages` (`{"content":"..."}`)
- `apps/frontend`：Vue + Vuetify 简易页面

## 运行方式

### 1) 启动后端

```bash
cd /home/runner/work/project-test/project-test/apps/backend
npm install
npm start
```

后端默认监听 `http://localhost:3000`。

### 2) 启动前端

```bash
cd /home/runner/work/project-test/project-test/apps/frontend
npm install
npm run dev
```

打开 Vite 显示的本地地址即可访问页面。
