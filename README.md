<div align="center">

# 闲物校园

**校园闲置物品交易平台**

面向高校学生的二手交易网站，涵盖物品发布与浏览、订单、评价、实时聊天、实名认证和管理后台。

![Java 17](https://img.shields.io/badge/Java-17-orange)
![Spring Boot 3](https://img.shields.io/badge/Spring%20Boot-3.x-green)
![Vue 3](https://img.shields.io/badge/Vue-3.x-brightgreen)
![License](https://img.shields.io/badge/License-MIT-blue)

</div>

---

## 项目简介

闲物校园采用前后端分离结构。后端提供 Spring Boot REST API、JWT 身份认证和 WebSocket 聊天，前端以 Vue 3 构建。MySQL 保存用户、商品和交易等业务数据，Redis 用于缓存、限流和令牌相关功能。

## 项目功能

| 用户端 | 管理端 |
| --- | --- |
| 用户注册、登录、密码找回及资料管理 | 运营数据统计与仪表盘 |
| 学生实名认证和审核 | 用户、商品和订单管理 |
| 发布、浏览、搜索和收藏闲置物品 | 商品审核、分类管理及用户反馈 |
| 下单、支付确认、发货、收货、取消及退款流程 | 实名认证审核和纠纷处理 |
| 订单评价和纠纷申请 | 管理操作日志 |
| WebSocket 即时聊天和站内通知 | 服务运行状态与监控指标 |
| 图片上传、图片处理和分片上传 | 碳减排数据统计 |

项目涉及的功能以代码实现和接口定义为准。测试账号、密码重置邮件和支付等功能可能需要额外的初始化数据或外部服务。

## 技术栈与环境

| 组件 | 项目要求 | 用途 |
| --- | --- | --- |
| JDK | 17 或更高版本 | Spring Boot 后端 |
| Maven | 3.8 或更高版本 | 后端依赖和构建 |
| Node.js | 20 或更高版本 | Vue 前端和测试工具 |
| npm | 随 Node.js 安装 | 前端依赖管理 |
| MySQL | 8.0 或更高版本 | 关系型数据库 |
| Redis | 7 或更高版本 | 缓存、限流等 |
| Git | 可用版本 | 拉取和管理项目 |

在 PowerShell 中检查基础工具版本：

```powershell
java -version
mvn -version
node --version
npm --version
git --version
```

后端以 JDK 17 为目标编译。Windows 上如果系统装有多个 JDK，请确认 Maven 使用的是 JDK 17。检查数据库服务和本机端口：

```powershell
Get-Service MySQL80
Test-NetConnection 127.0.0.1 -Port 3306
Test-NetConnection 127.0.0.1 -Port 6380
```

> 安装 Redis 的方式会随操作系统而异。启动 Redis 后，确保应用配置使用正确的主机、端口和密码。

## 本地开发

### 1. 下载项目

```powershell
git clone https://github.com/ZheJing0685/Idle_items_school.git
Set-Location Idle_items_school
```

如果电脑上已经有项目目录，请进入已有目录，不必重新克隆。

### 2. 准备 MySQL 数据库

启动 MySQL 8，并创建一个名为 `idle_items_school` 的空数据库。可以使用 MySQL Workbench，也可以在 MySQL 命令行中执行：

```sql
CREATE DATABASE idle_items_school
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
```

让应用使用有该数据库访问权限的 MySQL 用户。将下方的 `<自行设置的数据库密码>` 换成实际密码，并通过 MySQL 管理员账号执行以下命令：

```sql
CREATE USER 'idle_items_dev'@'localhost'
  IDENTIFIED BY '<自行设置的数据库密码>';
CREATE USER 'idle_items_dev'@'127.0.0.1'
  IDENTIFIED BY '<自行设置的数据库密码>';
GRANT ALL PRIVILEGES ON idle_items_school.*
  TO 'idle_items_dev'@'localhost';
GRANT ALL PRIVILEGES ON idle_items_school.*
  TO 'idle_items_dev'@'127.0.0.1';
```

如果已有同名用户，请检查现有账号和权限，不要重复创建或直接重设其他项目正在使用的账号。

项目根目录的 `sql/idle_items_school.sql` 含有完整表结构和演示数据。这个文件会删除并重建同名表，也会导入记录，**只在确认 `idle_items_school` 是新建且可以填入演示数据的空库时导入**。不要对已有业务数据库执行。若数据库通过项目 Flyway 迁移脚本初始化，则让应用启动时执行迁移，避免把 SQL 转储和迁移重复应用到同一数据库。

### 3. 准备本机环境变量

在项目根目录创建未纳入 Git 的 `.env`。可先复制示例：

```powershell
Copy-Item .env.example .env
notepad .env
```

将占位值替换为实际配置：

```dotenv
SPRING_PROFILES_ACTIVE=dev,local

DB_USERNAME=idle_items_dev
DB_PASSWORD=填写上面设置的数据库密码

REDIS_HOST=127.0.0.1
REDIS_PORT=6380
REDIS_PASSWORD=填写本机Redis密码

JWT_SECRET=填写Base64编码的至少32字节随机密钥
ENCRYPTION_SECRET_KEY=填写Base64编码的随机密钥
```

`JWT_SECRET` 在 Base64 解码后必须至少有 32 字节。可以在 PowerShell 本地生成随机密钥：

```powershell
[Convert]::ToBase64String(
  [Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
)
```

将生成结果直接粘贴到 `JWT_SECRET=` 后。对 `ENCRYPTION_SECRET_KEY` 也可以单独生成一个随机值。不要将密钥、数据库密码或真实用户数据提交到 Git 或粘贴到公开渠道。邮件找回密码功能需要时，再按实际 SMTP 服务填写 `MAIL_HOST`、`MAIL_PORT`、`MAIL_USERNAME`、`MAIL_PASSWORD` 和 `MAIL_FROM`。

开发配置从 `idle-items-school-backend/school-web/src/main/resources/application-dev.yml` 读取 MySQL 连接地址。确认 MySQL 正在 `127.0.0.1:3306` 监听，且 `.env` 中的账号有权访问目标数据库。Redis 开发端口默认为 `6380`。

### 4. 启动后端

在一个 PowerShell 窗口运行：

```powershell
Set-Location idle-items-school-backend
mvn package -DskipTests
java -jar school-web/target/school-web-1.0.0.jar
```

后端默认监听 `http://localhost:7000`。Flyway 会在应用启动时执行尚未应用的数据库迁移。首次启动可能需要 Maven 下载依赖。

### 5. 启动前端

在另一个 PowerShell 窗口运行：

```powershell
Set-Location idle-items-school-frontend
npm ci
npm run dev
```

浏览器打开 `http://localhost:5173`。Vite 开发服务器将 `/api` 和上传资源请求代理到 `http://localhost:7000`。

### 6. 常用地址

| 页面或服务 | 本地地址 |
| --- | --- |
| 前端开发页面 | [http://localhost:5173](http://localhost:5173) |
| 后端 API | [http://localhost:7000](http://localhost:7000) |
| Knife4j 接口文档 | [http://localhost:7000/doc.html](http://localhost:7000/doc.html) |
| Spring Boot 健康检查 | [http://localhost:7000/actuator/health](http://localhost:7000/actuator/health) |

本地接口文档由开发依赖提供。部署环境是否公开接口文档和健康检查端点，取决于对应 profile 的配置与安全规则。

## 配置说明

后端通过 Spring profile 加载配置。主要文件位于 `idle-items-school-backend/school-web/src/main/resources`。

| 文件 | 用途 |
| --- | --- |
| `application.yml` | 应用通用设置和默认 profile |
| `application-common.yml` | 各环境共享的 JPA、Flyway、监控和限流设置 |
| `application-dev.yml` | 本机开发数据库、Redis、日志和接口文档配置 |
| `application-local.yml` | 本机开发的可选设置 |
| `application-staging.yml` | 预发布环境设置 |
| `application-prod.yml` | 生产环境设置 |

本机开发通常使用 `SPRING_PROFILES_ACTIVE=dev,local`。启动失败时先检查启动日志列出的 profile、数据库连接和 Flyway 迁移结果。

API 按客户端 IP 分别统计普通接口、登录接口和其他认证接口的请求量，默认使用 60 秒的固定窗口。普通接口共享每 IP 每分钟 600 次额度；`/api/auth/login` 为 10 次；其他 `/api/auth/` 接口共享 60 次。CORS `OPTIONS` 预检不计入额度，超过上限返回 HTTP 429。

可通过 `RATE_LIMIT_DEFAULT_LIMIT`、`RATE_LIMIT_LOGIN_LIMIT`、`RATE_LIMIT_AUTH_LIMIT` 覆盖对应上限；`RATE_LIMIT_DEFAULT_WINDOW` 和 `RATE_LIMIT_LOGIN_WINDOW` 设置窗口秒数，其他认证接口使用普通接口的窗口。修改配置或环境变量后需要重启后端。

如需使用 Compose，先核对 [docker-compose.yml](docker-compose.yml) 和环境变量模板。当前 Compose 文件定义 Redis、后端和前端，**没有定义 MySQL 服务**，不能单独在全新电脑上创建完整数据库环境。Compose 网络中的服务地址也与本机运行后端时使用的 `127.0.0.1` 不同。完成数据库服务、profile、连接变量和密码配置核对之后再启动容器。

## API 与项目结构

后端接口通常位于 `/api`，使用 JWT 的接口按请求认证配置校验令牌。接口定义以控制器和 Spring Security 配置为准。开发环境启动成功后，可以通过 Knife4j 查看实际接口与请求参数。

```text
Idle_items_school/
├── idle-items-school-backend/
│   ├── pom.xml                    # Maven 聚合父工程
│   ├── school-common/             # 通用异常、返回体、常量及组件
│   ├── school-entity/             # JPA Entity、DTO、枚举和数据模型
│   ├── school-mapper/             # Spring Data JPA Repository
│   ├── school-service/            # 业务服务、事务、任务及业务切面
│   └── school-web/                # Controller、启动类、配置和唯一可执行 JAR
├── idle-items-school-frontend/
│   ├── src/                 # Vue 页面、组件、状态管理和 API
│   ├── tests/               # 单元测试和端到端测试
│   └── package.json
├── sql/                     # 数据库转储和演示数据
├── scripts/                 # 开发与测试辅助脚本
├── docker-compose.yml
└── README.md
```

[后端多模块迁移说明](docs/backend-multimodule-migration.md)包含完整目录、POM 和验证步骤。后端采用 Maven 模块分层，业务包仍采用 `controller`、`service`、`repository`、`entity` 和 `dto` 分包。MySQL 表结构演进由 Flyway 迁移脚本维护。

## 测试与质量检查

### 后端

在项目根目录执行：

```powershell
Set-Location idle-items-school-backend

# 运行单元及集成测试
mvn test

# 运行单元测试
mvn test '-Dtest=!*IntegrationTest' '-Dsurefire.failIfNoSpecifiedTests=false'

# 测试通过后校验整体 JaCoCo 覆盖率
mvn verify
```

集成测试使用 H2 和 TestRedisConfig 提供的 Redis 测试替身。详见[测试配置](idle-items-school-backend/school-web/src/test/resources/application-test.yml)和[商品集成测试所需的分类数据](docs/backend-multimodule-migration.md#verification)。

### 前端

```powershell
Set-Location idle-items-school-frontend

# 执行单元测试
npm run test:unit

# 执行端到端测试
npm run test:e2e

# 类型检查及 lint
npm run typecheck
npm run lint

# 构建生产静态文件
npm run build
```

## 常见问题

**后端提示无法连接 MySQL**

确认 `MySQL80` 服务正在运行、3306 端口可用，并核对 `.env` 的 `DB_USERNAME`、`DB_PASSWORD` 与数据库用户授权。可从项目根目录执行：

```powershell
Get-Service MySQL80
Test-NetConnection 127.0.0.1 -Port 3306
```

**Redis 连接失败**

确认 Redis 服务正在运行且监听开发配置的端口。核对 `REDIS_HOST`、`REDIS_PORT` 和 `REDIS_PASSWORD\)。忘记密码时，应先核对 Redis 实际启动配置，再更新本机配置，不要在公开聊天中发送密码。

**Flyway 校验失败**

先查看启动日志和数据库 `flyway_schema_history`。确认迁移文件与此数据库记录的版本、checksum 相符，再决定如何修复。不要直接修改已在其他环境应用过的旧迁移，也不要对已有数据库导入含 `DROP TABLE` 的转储。

**打开前端但 API 请求失败**

先确认后端 `7000\) 端口已监听、后端启动日志无迁移错误，再检查浏览器开发者工具的 Network 面板和 Vite 控制台输出。

## CI 与部署

仓库在 `.github/workflows/` 中维护后端测试、前端测试和构建工作流。GitHub Actions 及 Docker 的部署需要各自的环境密钥、数据库和 Redis 服务，并应确认运行 profile 使用的地址能从部署容器访问。

运行 Docker 部署前，应逐项核实 Compose 是否配置了实际运行所需的 MySQL、持久化数据卷、生产 profile 及全部必填密钥。仓库现有 Compose 文件不提供 MySQL 服务，克隆后不要假设 `docker compose up` 会自动建好数据库。

## 许可证

本项目根据 [MIT License](LICENSE) 授权。
