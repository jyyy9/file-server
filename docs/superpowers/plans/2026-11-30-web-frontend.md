# Web 前端（百度网盘风格）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给 C++ FileServer 加一个百度网盘风格的浏览器前端（欢迎页 → 两种登录 → 注册 → 文件列表/上传/下载/删除），通过 Node 桥接服务连现有二进制协议后端。

**Architecture:** 浏览器（React + Vite SPA）通过 HTTP/REST 调 Node.js 桥接服务（8081），桥接服务作为二进制协议客户端连 C++ 网关（8080）。后端新增 `phone` 字段和按手机号登录；短信验证码用"模拟短信"（生成 6 位码打印到日志）。上传/下载二进制全程走协议的 `binary_data` 字段，不经过 JSON。

**Tech Stack:** C++11（muduo + MySQL，后端）、Node.js ≥18（桥接，标准库 + `ws` 可选）、React 18 + Vite（前端）。

**Spec:** `docs/superpowers/specs/2026-11-30-web-frontend-design.md`

## Global Constraints

- C++ 二进制协议不变：24B 大端头（magic 0x4D46、version 1、msg_type、body_length、data_length、request_id、CRC32）+ JSON body + binary data。
- 后端错误码是整数：`0` 成功、`-1` 失败、`-2` 参数错误、`-3` 认证失败（不是 Python 那套 `'OK'`）。
- token 放在 JSON body 的 `token` 字段里传递（不是协议头）。
- 文件分块 4 MiB（`kDefaultChunkSize`），上传必须先 `upload_start` 拿到 file_id/offset，再 `upload_data` 分块，最后 `upload_finalize`。
- 文件二进制只走 `binary_data` 字段，绝不 base64 或塞进 JSON 字符串（回归 bug：非 UTF-8 二进制会让 nlohmann::json 序列化抛异常）。
- 短信验证码用模拟方式：生成 6 位数字码，存内存带 5 分钟有效期，打印到桥接日志；不发真实短信。
- 前端复刻百度网盘观感：蓝黑科技感；左侧导航/顶部多数按钮为装饰，只"上传 + 文件列表操作"接后端。
- 单体 + 微服务两种后端模式都要支持（改动两处都做）。

## Review Focus

1. **重复手机号注册**：用已存在的 phone 注册应返回明确失败（`-1`），不能崩溃或覆盖旧账号。
2. **不存在的手机号登录**：`login_phone` 对未注册 phone 应返回失败，桥接转成"该手机号未注册，去注册"。
3. **非 UTF-8 二进制文件上传/下载**：随机二进制内容全程 MD5 一致（回归我们刚修的 bug）。
4. **验证码过期/重复使用**：过期或错误的验证码应被拒绝；验证码一次性使用。
5. **未登录（无 token）操作**：不带 token 的 list/upload/delete 应返回 `-1`（认证失败），前端跳回登录。

---

## 文件结构

```
database/schema.sql                         # user 表加 phone 列（新装）
database/user.h                             # User 实体加 phone
database/user_dao.h/.cc                     # insert/query 带 phone；新增 FindByPhone
services/user_service.h/.cc                 # Register 加 phone 参数；新增 LoginByPhone
gateway/bin/server_main.cc                  # 单体：register 收 phone、login_phone 路由、list 返回 create_time
gateway/bin/gateway_main.cc                 # 微服务：register 转发 phone、login_phone 路由
services/user_service_server.cc             # 微服务：Register RPC 收 phone、新增 LoginByPhone RPC
services/file_service_server.cc             # 微服务：QueryFiles 返回 create_time
test/user_auth_test.cc                      # 扩展：phone 注册/登录测试

web/bridge/package.json                     # Node 桥接项目（type: module）
web/bridge/src/wire.js                      # 24B 头 + JSON + binary + CRC32 编解码（TCP 客户端）
web/bridge/src/backend.js                   # C++ 网关客户端：register/login/login_phone/list/delete/upload/download
web/bridge/src/sms.js                       # 模拟短信验证码（生成/校验/过期）
web/bridge/src/server.js                    # HTTP REST + 静态托管 + 文件上传下载流式
web/bridge/test/wire.test.js                # wire 帧编解码单测（mock TCP 对端）

web/frontend/                               # Vite + React 项目
web/frontend/src/api.js                     # 前端 HTTP 客户端（fetch 封装 + token）
web/frontend/src/pages/Welcome.jsx          # 欢迎页（左文字 + 右图 + 去登录）
web/frontend/src/pages/Login.jsx            # 登录弹窗（手机号验证码 / 用户名密码 两 tab）
web/frontend/src/pages/Register.jsx         # 注册页（手机号 + 用户名 + 密码）
web/frontend/src/pages/Main.jsx             # 文件主页（列表 + 上传进度 + 下载 + 删除）
web/frontend/src/App.jsx / main.jsx / styles
```

---

## Task 1: 后端数据层加 phone

**Files:**
- Modify: `database/schema.sql`（user 表加 `phone` 列）
- Modify: `database/user.h`（User 实体加 `phone`）
- Modify: `database/user_dao.h` / `database/user_dao.cc`（Insert 带 phone；新增 `FindByPhone`）
- Test: `test/user_auth_test.cc`

**Interfaces:**
- Produces: `database::User` 有 `std::string phone`；`UserDAO::Insert(const User&)` 会写入 phone；`UserDAO::FindByPhone(const std::string& phone) -> UserPtr`（返回 nullptr 表示不存在）。

- [ ] **Step 1: 写失败测试**——在 `test/user_auth_test.cc` 加 `RegisterWithPhone_FindByPhone`：Insert 一个带 phone 的用户，`FindByPhone` 能查到；`FindByPhone("不存在的号")` 返回 nullptr。
- [ ] **Step 2: 运行确认失败**（编译不过：`FindByPhone` 不存在）
- [ ] **Step 3: 实现**——`schema.sql` 加 `phone VARCHAR(20) NOT NULL DEFAULT ''`；`user.h` 加 `phone` 字段；`user_dao.cc` 的 Insert SQL/绑定加 phone 列，新增 `FindByPhone`（`SELECT ... WHERE phone=?`）。
- [ ] **Step 4: 运行确认通过**（需 MySQL 已启动 + 已 `ALTER TABLE user ADD COLUMN phone VARCHAR(20) NOT NULL DEFAULT '';`）
- [ ] **Step 5: Commit**

## Task 2: UserService 加 Register(phone) 和 LoginByPhone

**Files:**
- Modify: `services/user_service.h` / `services/user_service.cc`
- Test: `test/user_auth_test.cc`

**Interfaces:**
- Produces: `UserService::Register(const std::string& username, const std::string& password, const std::string& phone) -> std::string`（phone 可为空串，返回 token，失败返回空串）；`UserService::LoginByPhone(const std::string& phone) -> std::string`（找到则刷新并返回 token，否则空串）。

- [ ] **Step 1: 写失败测试**——`Register_WithPhone_Then_LoginByPhone`：Register 带 phone 返回非空 token；`LoginByPhone(phone)` 返回非空 token；重复 phone 注册返回空串。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——Register 增加 phone 参数并校验重复 phone（`FindByPhone`）；新增 LoginByPhone（`FindByPhone` + `UpdateToken`）。
- [ ] **Step 4: 运行确认通过**
- [ ] **Step 5: Commit**

## Task 3: 单体网关路由（register 收 phone、login_phone、list 加 create_time）

**Files:**
- Modify: `gateway/bin/server_main.cc`
- Test: `test/integration_test.cc`（或手动 CLI 验证）

**Interfaces:**
- Consumes: `UserService::Register(username,password,phone)`、`LoginByPhone(phone)`（Task 2）
- Produces: 协议命令 `register`（收 `phone`）、`login_phone`（收 `phone`）、`list` 返回每条含 `create_time`。

- [ ] **Step 1: 写失败测试**——`test/integration_test.cc` 加场景：register 带 phone → login_phone 拿 token → list 返回的 files 每项含 `create_time`。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——`register` 路由读 `j["phone"]` 传入 Register；新增 `login_phone` 路由（调 `LoginByPhone`，返回 `{token}`）；`list` 序列化加 `create_time`。
- [ ] **Step 4: 运行确认通过**（启动 `fileserver_server` + 跑 integration_test）
- [ ] **Step 5: Commit**

## Task 4: 微服务网关路由（register 转发 phone、login_phone、QueryFiles 加 create_time）

**Files:**
- Modify: `gateway/bin/gateway_main.cc`
- Modify: `services/user_service_server.cc`
- Modify: `services/file_service_server.cc`

**Interfaces:**
- Consumes: Task 2 的 `Register(...,phone)`、`LoginByPhone`。
- Produces: 微服务 RPC `Register` 收 `phone`；新增 RPC `LoginByPhone`；`QueryFiles` 返回每条含 `create_time`；网关 `login_phone` 路由通过 `CallRpc` 转发。

- [ ] **Step 1: 写失败测试**——同 Task 3 场景，但跑微服务模式（4 进程 + gateway_server）。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——`user_service_server.cc` 的 Register RPC 读 `phone` 传入、新增 `LoginByPhone` RPC；`gateway_main.cc` 的 register 路由透传 `phone`、新增 `login_phone` 路由；`file_service_server.cc` 的 QueryFiles 序列化加 `create_time`。
- [ ] **Step 4: 运行确认通过**（微服务 4 进程 + integration_test）
- [ ] **Step 5: Commit**

## Task 5: 桥接服务脚手架 + 二进制协议编解码（wire.js）

**Files:**
- Create: `web/bridge/package.json`（`"type":"module"`，无第三方依赖，用 Node 内置 `net`/`zlib`/`http`）
- Create: `web/bridge/src/wire.js`
- Test: `web/bridge/test/wire.test.js`

**Interfaces:**
- Produces: `wire.encode(meta: object, binary: Buffer = Buffer.alloc(0), rid: number = 1) -> Buffer`（返回完整帧）；`wire.decode(buf: Buffer) -> {meta, binary, rid}`；`wire.crc32(buf)`；`wire.MAGIC = 0x4D46`。

- [ ] **Step 1: 写失败测试**——`encode_decode_roundtrip`：encode 一个 `{cmd:'login'}` + 二进制，decode 回来 meta/binary/rid 一致；`crc32` 对已知字节返回已知值。
- [ ] **Step 2: 运行 `node --test web/bridge/test/` 确认失败**
- [ ] **Step 3: 实现**——按 24B 头（`!HHIIIII` 大端）+ JSON + binary + CRC32（`zlib.crc32`）实现 encode/decode。
- [ ] **Step 4: 运行确认通过**
- [ ] **Step 5: Commit**

## Task 6: 桥接后端客户端 + 模拟短信 + 认证 API

**Files:**
- Create: `web/bridge/src/backend.js`（TCP 客户端，连 C++ 网关 8080，同步请求/响应，复用 wire.js）
- Create: `web/bridge/src/sms.js`（生成 6 位码、内存 Map 存 `{code,expires}`、`printToLog`）
- Create: `web/bridge/src/server.js`（HTTP 服务，路由：`POST /api/send-sms`、`POST /api/register`、`POST /api/login`、`POST /api/login-phone`）
- Test: `web/bridge/test/backend.test.js`（连运行中的 C++ 后端，集成测试）

**Interfaces:**
- Consumes: `wire.encode/decode`（Task 5）
- Produces: `backend.call(meta: object, binary?: Buffer) -> {code, data, binary}`（发请求等响应，把 C++ 整数 `code` 透传）；`sms.create(phone) -> code`、`sms.verify(phone, code) -> boolean`；HTTP 路由返回 JSON `{code, token?, msg}`。

- [ ] **Step 1: 写失败测试**——`backend.test.js`：`backend.call({cmd:'login_phone', phone})` 对已注册 phone 返回 `code===0` 且 `data.token` 非空；`sms.create('138...')` 返回 6 位数字、`verify` 正确/错误/过期分别 true/false/false。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——backend.js 用 `net.Socket` 连网关、写请求帧、读完整帧（按 header 长度读 body+data）、按 request_id 匹配；sms.js 用 `Math.random` 生成码 + 5 分钟过期；server.js 用 `http` 模块，路由解析 JSON body，send-sms 打印日志，login-phone 先 `sms.verify` 再 `backend.call`。
- [ ] **Step 4: 运行确认通过**（需 C++ 后端在 8080 运行）
- [ ] **Step 5: Commit**

## Task 7: 桥接文件操作 API（list/delete/upload/download，含分块 + MD5 + 进度）

**Files:**
- Modify: `web/bridge/src/backend.js`（或新增 `web/bridge/src/files.js`）
- Modify: `web/bridge/src/server.js`
- Test: `web/bridge/test/files.test.js`

**Interfaces:**
- Consumes: `backend.call`（Task 6）
- Produces: HTTP 路由 `GET /api/files`（带 token）、`POST /api/upload`（multipart 或原始二进制，带 token）、`GET /api/download/:id`、`DELETE /api/files/:id`；`files.upload(token, filename, buffer)` 内部做 `upload_start → upload_data(4MiB) → upload_finalize` 并算 MD5；`files.download(token, id)` 走 `download + download_chunk` 拼回。

- [ ] **Step 1: 写失败测试**——`files.test.js`：上传一个随机 10 MiB 二进制（含非 UTF-8 字节），再 download 回来，`crypto.createHash('sha256')` 前后一致；list 能列出；delete 后再 download 返回失败。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——upload 用 `crypto.createHash('md5')` 算整文件 MD5，分 4 MiB 调 `upload_data`（binary 走 `wire` 的 binary 字段）；download 用 `download` 拿 filesize 再循环 `download_chunk` 拼 Buffer；list 透传 `create_time`；delete 透传 file_id。
- [ ] **Step 4: 运行确认通过**
- [ ] **Step 5: Commit**

## Task 8: React + Vite 脚手架 + API 客户端 + 路由

**Files:**
- Create: `web/frontend/`（Vite React 模板，`npm create vite@latest`）
- Create: `web/frontend/src/api.js`（`fetch` 封装，token 存 `localStorage`，自动带 `Authorization`）
- Create: `web/frontend/src/App.jsx`（路由：`/` 欢迎页、`/register`、`/main`）

**Interfaces:**
- Produces: `api.loginPhone(phone, code)`、`api.loginUser(username, password)`、`api.register(phone, username, password)`、`api.sendSms(phone)`、`api.listFiles()`、`api.upload(file, onProgress)`、`api.download(id)`、`api.remove(id)`，均返回 Promise；未登录 401 时清 token 跳登录。

- [ ] **Step 1: 写失败测试**——（前端用构建校验 + 手动冒烟）`npm run build` 通过；`npm run dev` 起服务能打开页面。
- [ ] **Step 2: 运行确认失败**（脚手架未建）
- [ ] **Step 3: 实现**——初始化 Vite React 项目；`api.js` 封装 fetch（dev 用 `vite.config.js` 的 proxy 把 `/api` 转发到 8081）；App 路由。
- [ ] **Step 4: 运行确认通过**（`npm run build` 成功、dev 能打开）
- [ ] **Step 5: Commit**

## Task 9: 欢迎页 + 登录弹窗 + 注册页

**Files:**
- Create: `web/frontend/src/pages/Welcome.jsx`、`Login.jsx`、`Register.jsx`
- Modify: `web/frontend/src/App.jsx`

**Interfaces:**
- Consumes: `api.*`（Task 8）

- [ ] **Step 1: 写失败测试**——（视觉为主，用 Playwright 或手动冒烟）登录弹窗两 tab 可切换；sendSms 后按钮变倒计时；注册后跳登录。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——Welcome：左文字 + 右占位 SVG 可爱图 + 去登录；Login：两 tab（手机号验证码 / 用户名密码）+ 去注册链接；Register：手机号 + 用户名 + 密码。蓝黑科技感配色（深蓝黑底 + 亮青/蓝点缀）。登录成功存 token 跳 `/main`。
- [ ] **Step 4: 运行确认通过**
- [ ] **Step 5: Commit**

## Task 10: 文件主页（列表 + 上传进度 + 下载 + 删除）

**Files:**
- Create: `web/frontend/src/pages/Main.jsx`

**Interfaces:**
- Consumes: `api.listFiles/upload/download/remove`（Task 8）

- [ ] **Step 1: 写失败测试**——（手动冒烟 + Playwright 可选）上传显示进度条；下载触发浏览器下载；删除后列表刷新。
- [ ] **Step 2: 运行确认失败**
- [ ] **Step 3: 实现**——左侧导航（装饰）+ 顶部"上传"按钮（`<input type=file>` + `XMLHttpRequest` 走 `upload.onprogress`）+ 文件列表（文件名/大小/上传时间，每行下载/删除）+ 底部存储信息（可选）+ 右侧详情面板（可选）。复刻百度网盘图1 布局。
- [ ] **Step 4: 运行确认通过**
- [ ] **Step 5: Commit**

---

## 交付顺序

后端（Task 1–4）→ 桥接（Task 5–7）→ 前端（Task 8–10）。每个 Task 结束可独立验证。全部完成后：后端 8080 + 桥接 8081 + 前端 dev 服务器，浏览器访问 `localhost:5173` 走完整流程。
