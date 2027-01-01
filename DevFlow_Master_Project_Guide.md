# DevFlow --- Product & Engineering Master Guide

> **Document purpose:** The single source of truth for DevFlow's product
> vision, scope, architecture, workflows, implementation plan, and
> engineering standards.\
> **Project type:** Full-stack SaaS application\
> **Status:** Backend modules are built, including dashboard, analytics,
> decision logs, the knowledge hub, invitations, and member management.
> Milestones, Redis, scoring features, and the frontend are not built
> yet. See section 25 for details.

------------------------------------------------------------------------

## 1. Executive summary

**DevFlow** is a developer-focused project management platform for
startups and software teams. It brings day-to-day execution, team
collaboration, project visibility, and engineering-health insights into
one workspace.

The product should go beyond a basic task tracker. It should help a team
answer:

-   What is being built, by whom, and by when?
-   What is blocked, overdue, at risk, or dependent on other work?
-   Is work distributed reasonably across the team?
-   Is a project healthy, or are risks accumulating?
-   What decisions were made, and why?
-   Where can the team find project knowledge and technical context?
-   Is a feature actually ready to be released?

DevFlow is intended to be a **single, coherent SaaS application**, not a
collection of disconnected demos. The core workflow is workspace → team
→ project → task → collaboration, with dashboards and analytics using
the underlying project data.

### Product positioning

**DevFlow shows small software teams what is about to slip, who it will
hold up, and which decision caused it.**

Most trackers record *what* the work is. DevFlow also keeps *why* it is
being done and *what happens next* if something changes. That is the
reason to choose it over a general task tracker.

-   **First audience:** software teams of about 3 to 20 people, where one
    blocked person or one forgotten decision is felt by everyone.
-   **What we compete on:** early warnings with visible reasons, and
    decisions that stay connected to the work.
-   **What we do not compete on:** the number of integrations, custom
    workflow builders, or large-company reporting.

Tasks, projects, teams, and comments are the base every tracker needs.
The signature features in section 4.3 are what make DevFlow its own
product.

### Product principle

Build the dependable project-management foundation first. Add analytics
and differentiated engineering features only when their underlying data
and workflows are reliable.

------------------------------------------------------------------------

## 2. Product goals

### 2.1 Primary goals

1.  Provide a structured place for organizations/workspaces to manage
    teams and projects.
2.  Make task ownership, status, priority, due dates, and progress easy
    to understand.
3.  Support collaboration through task comments and shared project
    context.
4.  Give users useful workspace and project dashboards.
5.  Surface delivery risks and workload issues using explainable
    metrics.
6.  Preserve important engineering decisions and project knowledge.
7.  Deliver a maintainable, secure, testable full-stack application
    suitable for a serious portfolio and future SaaS evolution.

### 2.2 Success criteria

The product should demonstrate that:

-   A user can register, authenticate, and manage their profile.
-   Workspace members can collaborate within the correct access
    boundaries.
-   Workspace roles are enforced consistently by the backend.
-   Teams, projects, tasks, milestones, and comments work end to end.
-   Lists support practical filtering, sorting, and pagination.
-   Dashboards show data that agrees with the underlying records.
-   Analytics explain how a score or warning was calculated.
-   Users cannot access another workspace's private data by changing an
    ID.
-   The application handles invalid input, expired sessions, deleted
    records, and empty states predictably.
-   The frontend remains responsive and usable across common desktop and
    mobile widths.

------------------------------------------------------------------------

## 3. Target users and roles

### 3.1 Target users

-   Founders and workspace owners at small software companies
-   Engineering managers and team leads
-   Developers and contributors
-   Project/product managers
-   Startup teams that need delivery visibility without adopting a large
    enterprise tool

### 3.2 Workspace roles

The current backend authorization model uses workspace membership and
roles. The main role concepts are:

  -----------------------------------------------------------------------
  Role                                Intended responsibility
  ----------------------------------- -----------------------------------
  OWNER                               Owns the workspace and controls
                                      workspace-level administration

  ADMIN                               Manages workspace collaboration and
                                      administrative operations

  MEMBER                              Participates in teams and projects
                                      and performs assigned work
  -----------------------------------------------------------------------

The exact permission matrix should be centralized and documented as
implementation is finalized. Do not rely on frontend role checks for
security; the backend is authoritative.

### 3.3 Core authorization rule

Every workspace-scoped operation must verify that the authenticated user
belongs to the relevant workspace and has the required role or
resource-level permission.

------------------------------------------------------------------------

## 4. Product scope

### 4.1 Core product capabilities

  -----------------------------------------------------------------------
  Area                    Capability              Purpose
  ----------------------- ----------------------- -----------------------
  Authentication          Registration, login,    Secure user access
                          logout,                 
                          session/refresh-token   
                          lifecycle               

  Users                   Profile retrieval and   User identity and
                          updates, active-user    account state
                          enforcement             

  Workspaces              Create, view, update,   Tenant boundary
                          manage membership       

  Teams                   Create and manage teams Organize people
                          and team membership     

  Projects                Create and manage       Organize delivery
                          projects within a       
                          workspace/team          

  Tasks                   Task lifecycle,         Track execution
                          ownership, status,      
                          priority, dates,        
                          milestones              

  Comments                Add, list, view, edit,  Collaboration
                          and delete task         
                          comments                

  Dashboard               Workspace and project   At-a-glance visibility
                          summaries               

  Analytics               Delivery and            Explain project health
                          engineering indicators  

  Search/list utilities   Search, filter, sort,   Navigate growing
                          paginate                datasets
  -----------------------------------------------------------------------

### 4.2 Differentiating features

These are planned product differentiators, not assumptions that they are
already implemented.

  -----------------------------------------------------------------------
  Feature                             Intended value
  ----------------------------------- -----------------------------------
  Engineering Health Score            A transparent overall view of
                                      project/team execution health

  Workload Balance Dashboard          Identify uneven assignment and
                                      overloaded contributors

  Project Risk Score                  Surface delivery risk using
                                      explainable signals

  Task Dependency Graph               Visualize task relationships and
                                      potential blockers

  Decision Log                        Record important technical/product
                                      decisions and their rationale

  Knowledge Hub                       Keep project documentation and
                                      useful engineering knowledge
                                      discoverable

  Feature Readiness Score             Evaluate whether a feature is ready
                                      for release based on defined
                                      criteria
  -----------------------------------------------------------------------

### 4.3 Signature features

These are the features that set DevFlow apart. They all use data the core
modules already hold, so they extend existing modules instead of adding
new ones. Full specifications are in sections 14.8 to 14.12.

| Feature | Question it answers | Built in |
|---|---|---|
| Decision Impact | A decision changed. Which tasks were built on it? | Phase 7 |
| Blocker Impact | Who is waiting on this task, and what should we unblock first? | Phase 7 |
| Promise History | How often has this date moved, and why? | Recorded from Phase 3, shown in Phase 7 |
| What-If Preview | If this slips three days, what else moves? | Phase 7 |
| Catch-Up Brief | What changed since I was last here? | Phase 7 |

### 4.4 Explicitly excluded from the current architecture

To keep the project achievable and coherent, the current plan does
**not** require:

-   Microservices
-   GraphQL
-   WebSockets or real-time socket infrastructure
-   Docker or Kubernetes
-   BullMQ or a dedicated job-queue platform
-   AWS-specific infrastructure, Nginx, or a complex cloud deployment
    design

These exclusions do not prevent reconsideration later, but they are not
part of the current implementation plan. Prefer a straightforward
modular monolith and request/response APIs.

### 4.5 Scope discipline

Do not invent extra product modules simply to make the application look
larger. Prioritize completing, securing, testing, and integrating the
agreed modules.

A new idea is added only if it helps a team see a problem earlier or
understand why something changed. Otherwise it goes on a later list.

------------------------------------------------------------------------

## 5. Main user journeys

### 5.1 New user onboarding

1.  User registers with valid details.
2.  Backend validates input and creates the account with a securely
    hashed password.
3.  User authenticates.
4.  User creates a workspace or accepts an invitation link.
5.  User becomes a workspace member with an assigned role.
6.  User lands on the workspace dashboard.
7.  User creates or joins a team and starts a project.

### 5.2 Workspace and project setup

1.  Workspace owner creates a workspace.
2.  Workspace owner/admin manages membership.
3.  A team is created under the workspace.
4.  Team members are assigned.
5.  A project is created in the workspace and associated with the
    appropriate team where supported.
6.  Project details and dates are configured.
7.  Tasks and milestones are added.

### 5.3 Task execution

1.  A member opens a project.
2.  The member creates a task with title and relevant details.
3.  The task is assigned to a contributor.
4.  Priority, status, due date, and milestone are set where applicable.
5.  Contributors update task progress/status.
6.  Contributors add comments to discuss work.
7.  Project and dashboard summaries reflect the updated records.

### 5.4 Collaboration through comments

1.  An authenticated workspace member opens a task.
2.  The backend verifies that the task belongs to a workspace the user
    can access.
3.  The member creates a comment.
4.  Authorized members can list and view comments.
5.  Only the comment author can edit their comment.
6.  The author or a workspace ADMIN/OWNER can delete it.
7.  Deletion is soft deletion through `deletedAt`; deleted content
    should not appear in normal comment results.

### 5.5 Dashboard and analytics

1.  User opens a workspace or project dashboard.
2.  Backend checks membership and resource access.
3.  Backend aggregates the relevant project/task/member data.
4.  Frontend displays summary cards, charts, workload and risk
    indicators.
5.  User can navigate from a summary to the underlying tasks or project
    records.
6.  Metric definitions and calculation timestamps should be visible
    where needed.

------------------------------------------------------------------------

## 6. System architecture

### 6.1 Architecture decision

Use a **modular monolith**:

-   One NestJS backend application
-   One PostgreSQL database
-   Prisma ORM
-   Redis for selected caching/optimization use cases
-   One React frontend application
-   Clear module boundaries inside the backend
-   Feature-oriented frontend organization

This keeps deployment and development manageable while preserving
separation of responsibilities.

### 6.2 High-level architecture diagram

``` mermaid
flowchart TB
    U[User / Browser] --> FE[React + TypeScript Frontend]
    FE --> API[HTTP REST API]
    API --> AUTH[Auth and Authorization]
    API --> MOD[NestJS Feature Modules]
    MOD --> DBL[Database Access Layer]
    DBL --> PRISMA[Prisma ORM]
    PRISMA --> PG[(PostgreSQL)]
    MOD --> CACHE[Cache Service]
    CACHE --> REDIS[(Redis)]
    MOD --> OBS[Logging and Error Handling]
```

### 6.3 Request lifecycle

``` mermaid
sequenceDiagram
    participant Browser
    participant Frontend
    participant API as NestJS API
    participant Guard as Auth/Role Guards
    participant Service
    participant Prisma
    participant DB as PostgreSQL

    Browser->>Frontend: User action
    Frontend->>API: HTTP request + session credentials
    API->>Guard: Authenticate and authorize
    Guard-->>API: Allow or reject
    API->>Service: Validated request
    Service->>Prisma: Query or transaction
    Prisma->>DB: SQL
    DB-->>Prisma: Result
    Prisma-->>Service: Domain data
    Service-->>API: Response data
    API-->>Frontend: Consistent API response
    Frontend-->>Browser: Update UI
```

### 6.4 Backend module boundaries

A module should own its controller, service, DTOs, and module
registration. Shared cross-cutting functionality belongs in `common`,
configuration belongs in `config`, and database integration belongs in
`database`.

------------------------------------------------------------------------

## 7. Technology stack

The following reflects the stack and direction discussed for DevFlow.
Exact package versions should be checked against the repository lockfile
before upgrades.

### 7.1 Backend

  Technology                  Responsibility
  --------------------------- -----------------------------------------------
  Node.js                     Runtime
  TypeScript                  Type safety
  NestJS                      Backend application framework
  Prisma 7                    ORM and schema/migration workflow
  PostgreSQL                  Primary relational database
  Redis                       Planned: caching and selected optimization
  REST                        Frontend/backend API contract
  Swagger                     API documentation, served at `/docs`
  Validation DTOs/pipes       Request validation
  Guards and decorators       Authentication and authorization
  Jest / Nest testing tools   Unit and integration tests

All backend packages are declared in `backend/package.json`. The backend
must install and build without the `package.json` in the parent folder.

### 7.2 Frontend

  Technology                  Responsibility
  --------------------------- ----------------------------------------------
  React                       UI
  TypeScript                  Type safety
  Vite                        Development/build tooling
  Tailwind CSS                Styling
  TanStack Query              Server-state fetching, caching, invalidation
  React Router                Application routing
  Sonner                      Toast notifications
  Reusable component system   Consistent UI primitives

The exact component/icon/chart libraries should follow the existing
frontend repository rather than introducing replacements without a
reason.

### 7.3 Data and infrastructure

-   PostgreSQL is the source of truth.
-   Redis is an optimization layer, not the primary source of truth.
-   Prisma migrations are version-controlled.
-   Environment variables hold secrets and environment-specific
    configuration.
-   Git and GitHub are used for source control and collaboration.
-   CI should run formatting/linting, type checks, tests, and production
    builds.

------------------------------------------------------------------------

## 8. Backend architecture and folder structure

The current backend structure is:

``` text
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── generated/
│   └── prisma/            # generated, not committed
├── prisma.config.ts
├── DevFlow_Master_Project_Guide.md
├── src/
│   ├── common/
│   │   ├── dto/           # shared pagination DTO
│   │   └── utils/
│   ├── database/
│   │   └── prisma/
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── workspaces/
│   │   ├── teams/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── comments/
│   │   ├── dashboard/
│   │   ├── analytics/
│   │   ├── decision-logs/
│   │   ├── knowledge/
│   │   └── health/
│   ├── app.module.ts      # also validates environment variables
│   ├── app.setup.ts       # settings shared by main.ts and the tests
│   └── main.ts
└── test/                  # end-to-end tests
    ├── setup/             # prepares the test database
    └── support/           # test app, users, and sample workspace
```

A typical feature module:

``` text
modules/<feature>/
├── <feature>.module.ts
├── controllers/
│   └── <feature>.controller.ts
├── services/
│   ├── <feature>.service.ts
│   └── <feature>.service.spec.ts
├── guards/                # only where needed
└── dto/
    ├── create-<feature>.dto.ts
    └── update-<feature>.dto.ts
```

Add files only when the feature needs them. Do not create empty
abstractions or duplicate shared utilities.

### 8.1 Responsibilities

-   **Controller:** HTTP routes, request/response boundary, DTO binding.
-   **Service:** business rules, authorization-aware operations,
    orchestration.
-   **DTO:** input validation and request contract.
-   **Guard/decorator:** authentication and role/permission enforcement.
-   **Prisma service:** database client access.
-   **Common filter/interceptor:** consistent errors and cross-cutting
    response behavior.

### 8.2 Backend modules

  -----------------------------------------------------------------------
  Module                              Responsibility
  ----------------------------------- -----------------------------------
  auth                                Registration, login, logout,
                                      token/session lifecycle

  users                               Current user and profile
                                      operations, active-user checks

  workspaces                          Workspace CRUD and membership

  teams                               Team CRUD and membership

  projects                            Project CRUD and project-level
                                      queries

  tasks                               Task CRUD, status/priority,
                                      assignment and dependencies
                                      (milestones are planned)

  comments                            Task discussion and soft deletion

  dashboard                           Aggregated workspace/project
                                      overview

  analytics                           Engineering and delivery metrics

  decision-logs                       Workspace decision records

  knowledge                           Workspace knowledge articles

  health                              API and database health check
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 9. Frontend architecture and application structure

The frontend should be organized by product feature, not as one large
collection of pages.

Suggested structure (adapt to the existing `ConstructMind`-style
conventions only if the actual DevFlow frontend already uses them; this
is the DevFlow target structure):

``` text
frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── router/
│   │   ├── providers/
│   │   └── layouts/
│   ├── components/
│   │   ├── ui/
│   │   ├── forms/
│   │   ├── feedback/
│   │   └── data-display/
│   ├── features/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── workspaces/
│   │   ├── teams/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── comments/
│   │   ├── dashboard/
│   │   ├── analytics/
│   │   ├── decision-log/
│   │   └── knowledge-hub/
│   ├── hooks/
│   ├── lib/
│   │   ├── api/
│   │   ├── query/
│   │   ├── utils/
│   │   └── constants/
│   ├── types/
│   ├── styles/
│   ├── App.tsx
│   └── main.tsx
└── package.json
```

### 9.1 Main application areas

1.  Authentication pages
2.  Workspace selection and creation
3.  Workspace dashboard
4.  Team listing and team details
5.  Project listing and project details
6.  Task list/board and task detail
7.  Comments/discussion section
8.  Analytics and engineering-health views
9.  Decision log
10. Knowledge hub
11. User profile and settings

Some navigation areas can be introduced progressively. Do not expose
unfinished features as if they were operational.

### 9.2 UI behavior standards

-   Show loading, empty, success, and error states.
-   Validate forms on the client for usability and on the server for
    correctness.
-   Use TanStack Query for server state.
-   Invalidate or update relevant queries after mutations.
-   Keep URL/query parameters aligned with shareable list filters when
    useful.
-   Avoid duplicating server data in unrelated local component state.
-   Use accessible labels, keyboard behavior, and semantic controls.
-   Keep role-based UI visibility consistent with backend permissions,
    while treating backend enforcement as final.

------------------------------------------------------------------------

## 10. Database design principles

### 10.1 PostgreSQL and Prisma

PostgreSQL is the primary persistent store. Prisma is used for schema
management, migrations, and typed database access.

The project uses Prisma 7 conventions:

-   Keep the Prisma schema under `backend/prisma/schema.prisma`.
-   Keep database connection configuration in `prisma.config.ts` as
    required by the installed Prisma 7 setup.
-   Generate the Prisma client to the configured
    `backend/generated/prisma` location.
-   Use the PostgreSQL driver adapter setup already established by the
    project.
-   Keep a single shared Prisma client instance in the NestJS database
    layer.
-   Commit migrations; do not manually edit the database schema without
    a corresponding migration.

Do not copy Prisma 6 datasource/client initialization examples into this
project without checking compatibility.

### 10.2 Core domain entities

The domain currently includes or anticipates:

-   User
-   RefreshToken/session-related records
-   Workspace
-   WorkspaceMember
-   Team
-   Team membership (depending on the existing schema representation)
-   Project
-   Task
-   Milestone (planned, Phase 3)
-   WorkspaceInvitation
-   TaskActivity, the task change history
-   Notification (planned, Phase 4)
-   DecisionLink, connecting decisions to work (planned, Phase 7)
-   Task relationship/dependency
-   Comment
-   DecisionLog
-   KnowledgeArticle

The precise field list and relation names must always be taken from the
current `schema.prisma`; this guide is a domain map, not a replacement
for the schema.

### 10.3 Relationship overview

``` mermaid
erDiagram
    USER ||--o{ WORKSPACE_MEMBER : joins
    WORKSPACE ||--o{ WORKSPACE_MEMBER : contains
    WORKSPACE ||--o{ TEAM : contains
    WORKSPACE ||--o{ PROJECT : contains
    TEAM }o--o{ USER : has_members
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ MILESTONE : contains
    TASK }o--o| MILESTONE : belongs_to
    TASK ||--o{ COMMENT : has
    TASK ||--o{ TASK_ACTIVITY : records
    USER ||--o{ COMMENT : writes
    TASK }o--o{ TASK : depends_on
    WORKSPACE ||--o{ DECISION_LOG : records
    USER ||--o{ DECISION_LOG : authors
    WORKSPACE ||--o{ KNOWLEDGE_ARTICLE : contains
    USER ||--o{ KNOWLEDGE_ARTICLE : authors
```

> This diagram is a conceptual relationship view. Validate exact
> cardinality, join models, optionality, and relation names against the
> live Prisma schema before changing migrations. `MILESTONE` is planned
> and does not exist in the schema yet.

### 10.4 Data integrity rules

-   Use UUID identifiers where established by the schema.
-   Enforce unique constraints for identity fields such as email.
-   Add indexes for frequent lookup/filter/order patterns.
-   Use foreign keys and transactions for related writes.
-   Use soft deletion only where the domain requires
    recoverability/history.
-   Exclude soft-deleted records from normal reads unless explicitly
    requested.
-   Scope workspace-owned records through workspace authorization.
-   Avoid N+1 query patterns and unbounded relation loading.
-   Do not return password hashes, refresh-token secrets, or internal
    security fields.

------------------------------------------------------------------------

## 11. Authentication and authorization

### 11.1 Authentication objectives

-   Secure registration and login
-   Password hashing
-   Access-token/session validation
-   Refresh-token lifecycle and rotation/revocation
-   Logout behavior
-   Active-user enforcement
-   Consistent handling of expired, invalid, or revoked credentials

The exact cookie/token transport and current implementation should be
preserved unless a deliberate security review approves a change.

### 11.2 Authentication flow

``` mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant Auth as Auth Controller
    participant Service as Auth Service
    participant DB as PostgreSQL

    User->>FE: Submit login form
    FE->>Auth: POST login
    Auth->>Service: Validate credentials
    Service->>DB: Find user
    DB-->>Service: User record
    Service->>Service: Verify password and active status
    Service->>DB: Create/rotate refresh-token record
    Service-->>Auth: Session/token result
    Auth-->>FE: Secure session response
    FE-->>User: Navigate to application
```

### 11.3 Refresh-token lifecycle

``` mermaid
flowchart TD
    A[Client makes authenticated request] --> B{Access credential valid?}
    B -->|Yes| C[Process request]
    B -->|No| D[Attempt refresh]
    D --> E{Refresh credential valid and active?}
    E -->|No| F[Clear client session and require login]
    E -->|Yes| G[Rotate refresh token]
    G --> H[Persist new token state and revoke old token]
    H --> I[Return new session/access credential]
    I --> C
```

### 11.4 Authorization flow

``` mermaid
flowchart TD
    A[Incoming request] --> B[Authenticate user]
    B --> C{User active?}
    C -->|No| X[Reject request]
    C -->|Yes| D[Resolve target resource and workspace]
    D --> E{Workspace membership exists?}
    E -->|No| X
    E -->|Yes| F[Check role/resource permission]
    F --> G{Allowed?}
    G -->|No| X
    G -->|Yes| H[Execute service operation]
    H --> I[Return result]
```

### 11.5 Authorization rules to verify

-   A user cannot read or mutate another workspace's records without
    membership.
-   Resource IDs supplied by the client must be checked against the
    authenticated user's accessible workspace.
-   Workspace OWNER/ADMIN permissions must be explicit.
-   Resource authorship rules must be enforced server-side.
-   Active-user checks must apply consistently, not only during login.
-   Avoid trusting `workspaceId`, `userId`, or role values sent by the
    browser.

------------------------------------------------------------------------

## 12. Backend API plan

The examples below describe resource boundaries and representative
routes. They are not a claim that every route is already implemented.
Preserve the existing route naming and DTO conventions when they differ.

**Where the current code differs from the tables below:**

-   Team, project, and task routes are all nested under their workspace,
    for example
    `/workspaces/:workspaceId/projects/:projectId/tasks/:taskId`.
-   Comment routes are `/tasks/:taskId/comments`, as listed.
-   Dashboard and analytics exist only at workspace level. Workload is
    part of the workspace analytics response.
-   People join a workspace by invitation, not by being added directly.
    Owners and admins use `POST`, `GET`, and `DELETE` on
    `/workspaces/:workspaceId/invitations`. The invited person uses
    `POST /invitations/preview` and `POST /invitations/accept`.
-   Members are managed with `GET /workspaces/:workspaceId/members`,
    `PATCH` and `DELETE` on `/workspaces/:workspaceId/members/:userId`,
    `POST /workspaces/:workspaceId/leave`, and
    `POST /workspaces/:workspaceId/transfer-ownership`.
-   Signed-in users change their password with
    `POST /auth/change-password`.
-   Decision logs are at `/workspaces/:workspaceId/decisions` and
    knowledge articles at `/workspaces/:workspaceId/knowledge`.
-   Paginated lists return a named array plus `pagination`, for example
    `{ "teams": [], "pagination": {} }`, not the `data`/`meta` shape in
    section 12.5.

Swagger at `/docs` lists every live route.

### 12.1 Authentication and user

  Method   Route              Purpose
  -------- ------------------ ------------------------------------
  POST     `/auth/register`   Create account
  POST     `/auth/login`      Authenticate
  POST     `/auth/refresh`    Refresh/rotate session credentials
  POST     `/auth/logout`     Revoke session
  GET      `/users/me`        Get current user
  PATCH    `/users/me`        Update profile

### 12.2 Workspaces and teams

  ------------------------------------------------------------------------------------
  Method                  Route                                Purpose
  ----------------------- ------------------------------------ -----------------------
  POST                    `/workspaces`                        Create workspace

  GET                     `/workspaces`                        List accessible
                                                               workspaces

  GET                     `/workspaces/:workspaceId`           Workspace detail

  PATCH                   `/workspaces/:workspaceId`           Update workspace

  GET                     `/workspaces/:workspaceId/members`   List members

  POST                    `/workspaces/:workspaceId/members`   Add/invite member, if
                                                               supported

  POST                    `/workspaces/:workspaceId/teams`     Create team

  GET                     `/workspaces/:workspaceId/teams`     List teams

  GET                     `/teams/:teamId`                     Team detail

  PATCH                   `/teams/:teamId`                     Update team
  ------------------------------------------------------------------------------------

### 12.3 Projects, tasks, and comments

  --------------------------------------------------------------------------------------
  Method                  Route                                  Purpose
  ----------------------- -------------------------------------- -----------------------
  POST                    `/workspaces/:workspaceId/projects`    Create project

  GET                     `/workspaces/:workspaceId/projects`    List projects

  GET                     `/projects/:projectId`                 Project detail

  PATCH                   `/projects/:projectId`                 Update project

  POST                    `/projects/:projectId/tasks`           Create task

  GET                     `/projects/:projectId/tasks`           List project tasks

  GET                     `/tasks/:taskId`                       Task detail

  PATCH                   `/tasks/:taskId`                       Update task

  DELETE                  `/tasks/:taskId`                       Delete/archive task
                                                                 according to domain
                                                                 policy

  GET                     `/tasks/:taskId/activity`              Task history, newest
                                                                 first, paginated

  POST                    `/tasks/:taskId/comments`              Create comment

  GET                     `/tasks/:taskId/comments`              Paginated comment list

  GET                     `/tasks/:taskId/comments/:commentId`   Get comment

  PATCH                   `/tasks/:taskId/comments/:commentId`   Edit own comment

  DELETE                  `/tasks/:taskId/comments/:commentId`   Soft-delete comment
  --------------------------------------------------------------------------------------

### 12.4 Dashboard and analytics

  -----------------------------------------------------------------------------------------------
  Method                  Route                                           Purpose
  ----------------------- ----------------------------------------------- -----------------------
  GET                     `/workspaces/:workspaceId/dashboard`            Workspace overview

  GET                     `/projects/:projectId/dashboard`                Project overview

  GET                     `/workspaces/:workspaceId/analytics`            Workspace metrics

  GET                     `/projects/:projectId/analytics`                Project metrics

  GET                     `/workspaces/:workspaceId/analytics/workload`   Workload view

  GET                     `/projects/:projectId/analytics/risk`           Project risk indicators
  -----------------------------------------------------------------------------------------------

Final route names and response contracts should be decided in each
module's implementation plan and documented in API documentation.

### 12.5 List query contract

Use a consistent query convention where appropriate:

``` text
?page=1&limit=20&sortBy=createdAt&sortOrder=desc&search=keyword&status=IN_PROGRESS
```

Rules:

-   Validate page and limit.
-   Set a sensible maximum page size.
-   Whitelist sortable fields.
-   Whitelist supported filters.
-   Use stable ordering, including a tie-breaker when needed.
-   Return pagination metadata consistently.
-   Do not accept raw SQL or arbitrary Prisma field names from clients.

A representative response shape:

``` json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Adopt one consistent response/error contract across the API. Avoid
wrapping some endpoints differently without a documented reason.

------------------------------------------------------------------------

## 13. Core module implementation details

### 13.1 Users

Responsibilities:

-   Retrieve current user
-   Update allowed profile fields
-   Enforce active-user status
-   Return only safe public/profile fields

Do not permit users to update privileged account fields such as role or
active status through a normal profile endpoint.

### 13.2 Workspaces

Responsibilities:

-   Create and retrieve workspaces
-   Update workspace details with role checks
-   List workspace members
-   Manage membership through invitations
-   Provide the authorization boundary for workspace-owned resources

**Invitation rules:**

-   Owners can invite admins and members. Admins can invite members only.
    Nobody can be invited as an owner.
-   A link works once and expires after 7 days. Inviting the same person
    again cancels the earlier link.
-   Only someone signed in with the invited email address can accept.
-   The link is shown once, when it is created. Only a hash of its token
    is stored.
-   Anyone holding a valid link can preview the workspace name, role,
    inviter, and invited email address without an account.

**Member rules:**

| Action | Owner | Admin | Member |
|---|---|---|---|
| See the member list | Yes | Yes | Yes |
| Change a role between admin and member | Yes | No | No |
| Remove a member | Yes | Yes | No |
| Remove an admin | Yes | No | No |
| Transfer ownership | Yes | No | No |
| Leave | After transferring ownership | Yes | Yes |

-   A workspace always has an owner. The owner cannot be removed or
    demoted. After a transfer, the previous owner becomes an admin.
-   When someone leaves or is removed, they also leave the workspace's
    teams, their unfinished tasks become unassigned, and the open
    invitations they sent are cancelled. Finished tasks keep their
    assignee.
-   Demoting an admin cancels the open invitations they sent.

### 13.3 Teams

Responsibilities:

-   Create and update teams within a workspace
-   Add/remove members according to permission rules
-   Verify that team members belong to the workspace
-   Prevent cross-workspace membership inconsistencies

### 13.4 Projects

Responsibilities:

-   Create/update projects within a workspace
-   Associate teams where applicable
-   Support project status and date metadata
-   Provide project task listing and summary information
-   Enforce workspace access on every route

**Lead and team rules:**

-   Every project has a lead: the workspace member responsible for its
    outcome. It is the person who created the project unless another
    member is chosen with `leadId`.
-   Owners and admins can change the lead but not clear it. When the lead
    leaves the workspace, `lead` becomes empty, which means the project
    needs a new one.
-   Being the lead gives no extra permissions for now.
-   A project can have several teams, and a team several projects.
    Sending `teamIds` replaces the whole list; leaving it out keeps it.
-   The project list can be filtered with `teamId` and `leadId`.

### 13.5 Tasks and milestones

Responsibilities:

-   Create/update tasks
-   Track status, priority, ownership, and relevant dates
-   Associate tasks with projects and milestones
-   Support task relationships/dependencies
-   Validate that assigned users and linked records belong to the
    correct workspace/project
-   Provide filtering, sorting, and pagination

Task status transitions and dependency semantics should be explicit. Do
not silently allow invalid transitions or dependency cycles if the
chosen domain rules prohibit them.

**History rules:**

-   Every change to a task is recorded with the person and the time:
    creating and deleting it, adding and removing dependencies, and each
    changed field with its old and new value.
-   The change and its history are saved together, so neither can exist
    without the other. Values that stay the same are not recorded.
-   Tasks that become unassigned because someone left or was removed are
    recorded too.
-   For a description, the history says only that it changed, not the
    text. Comments are not part of the history.
-   Any workspace member can read the history. Nobody can edit it.
-   Code that changes tasks in a new place must also write to
    `TaskActivity`.

**Due date rules:**

-   Setting the first due date needs no reason. Moving or removing one
    that was already set needs a `dueDateReason`: `SCOPE_GREW`,
    `BLOCKED`, `UNDERESTIMATED`, `PRIORITIES_CHANGED`, or `OTHER`.
-   `dueDateNote` adds an explanation. It is optional, except for
    `OTHER`.
-   A reason sent without moving a date is ignored.

### 13.6 Comments

Current discussed behavior:

-   `POST /tasks/:taskId/comments`
-   `GET /tasks/:taskId/comments`
-   `GET /tasks/:taskId/comments/:commentId`
-   `PATCH /tasks/:taskId/comments/:commentId`
-   `DELETE /tasks/:taskId/comments/:commentId`

Authorization:

-   Workspace members can create and read comments for accessible tasks.
-   Only the comment author can update a comment.
-   The author or workspace ADMIN/OWNER can delete a comment.
-   Delete is soft delete using `deletedAt`.
-   Normal reads exclude deleted comments.
-   Comment listing is paginated.

### 13.7 Dashboard

Dashboard should be an aggregation/read module, not a second source of
truth.

Potential dashboard sections:

-   Project counts by status
-   Task counts by status/priority
-   Overdue tasks
-   Upcoming deadlines
-   Recently updated projects/tasks
-   Team workload summary
-   Project risk/health indicators once metrics are implemented

Keep dashboard queries efficient. Use only the data needed for the
selected dashboard view.

### 13.8 Analytics

Analytics should calculate metrics from documented definitions. A score
must not be an unexplained arbitrary number.

For every metric, define:

-   What it measures
-   Inputs and time window
-   Formula or scoring rules
-   Treatment of missing data
-   Whether higher or lower is better
-   How often it is calculated
-   Whether the result is computed live or cached
-   How users can inspect contributing records

------------------------------------------------------------------------

## 14. Differentiating feature specifications

### 14.1 Engineering Health Score

**Goal:** Provide a transparent view of engineering/project execution
health.

Possible input categories to evaluate during design:

-   Task completion and overdue patterns
-   Work in progress and aging tasks
-   Blocked work
-   Workload distribution
-   Project deadline proximity
-   Dependency bottlenecks

Do not finalize weights until the team has tested the metric against
realistic sample projects. Show contributing indicators and avoid
presenting the score as an objective prediction.

### 14.2 Workload Balance Dashboard

**Goal:** Help managers identify over-assignment and uneven
distribution.

Potential signals:

-   Number of active assigned tasks
-   Task priority
-   Estimated effort, if reliable estimates exist
-   Due-date concentration
-   Overdue work
-   Work in progress per member

A raw task count is not enough to represent workload if tasks vary
greatly in effort. If effort estimates are unavailable, label the view
as an approximate workload indicator.

### 14.3 Project Risk Score

**Goal:** Highlight projects with increasing delivery risk.

Potential signals:

-   Overdue tasks
-   Tasks nearing due dates
-   Blocked tasks
-   Critical dependencies
-   Unassigned work
-   Milestone slippage
-   Concentrated workload

The score should link back to the tasks and conditions causing the risk.

### 14.4 Task Dependency Graph

**Goal:** Show relationships between tasks and help users understand
blockers.

Expected behavior:

-   Display tasks as nodes and dependencies as directed edges.
-   Show blocked/blocked-by relationships.
-   Navigate from a node to task details.
-   Detect cycles if cycles are disallowed.
-   Keep graph queries scoped to a project/workspace.
-   Provide a useful list fallback for accessibility and dense graphs.

### 14.5 Decision Log

**Goal:** Preserve why important technical/product decisions were made.

Potential record fields:

-   Title
-   Context/problem
-   Decision
-   Rationale
-   Status (for example proposed/accepted/superseded, if adopted)
-   Author
-   Created/updated timestamps
-   Related project or workspace
-   Related links/records where supported

The exact status set and relation model remain design decisions unless
already present in the schema.

### 14.6 Knowledge Hub

**Goal:** Make project knowledge searchable and reusable.

Potential content:

-   Technical setup notes
-   Architecture explanations
-   Runbooks
-   Project conventions
-   Frequently used links
-   Troubleshooting notes

Define ownership, visibility, editing permissions, and archival behavior
before implementation.

### 14.7 Feature Readiness Score

**Goal:** Help teams assess whether a feature is ready for release.

Potential checklist dimensions:

-   Implementation complete
-   Tests completed
-   Review completed
-   Acceptance criteria met
-   Documentation updated
-   Dependencies resolved
-   Known blockers addressed

Treat this as a configurable readiness checklist/indicator, not a
substitute for release approval or automated quality gates.

### 14.8 Decision Impact

**Goal:** When a decision changes, show the work that depended on it.

-   A decision can be linked to projects, tasks, and knowledge articles.
-   A decision has a status: proposed, accepted, or superseded.
-   A decision can list the assumptions behind it and a review date.
-   Replacing a decision links the old one to the new one and marks its
    unfinished tasks as **needs recheck**.
-   The mark stays until someone confirms the task is still right or
    updates it. The confirmation is recorded.
-   Decisions past their review date appear on the dashboard.

### 14.9 Blocker Impact

**Goal:** Help a team decide what to unblock first.

-   For each unfinished task, follow its dependencies and count the
    unfinished tasks after it, the people assigned to them, and their
    estimated hours.
-   Rank tasks in an **unblock first** list by people waiting, then hours
    held up, then nearest due date.
-   Show the tasks behind every number.
-   When estimates are missing, say how many tasks have none instead of
    guessing.

### 14.10 Promise History

**Goal:** Make moving dates visible without blaming people.

-   Changing a due date that was already set requires a short reason:
    scope grew, blocked, underestimated, priorities changed, or other.
-   Keep the old date, new date, reason, person, and time.
-   Show the original date, the current date, and the number of moves.
-   Show common reasons per project, never a ranking of people.

The changes and their reasons are recorded since Phase 3 (section 13.5).
The view itself comes in Phase 7.

### 14.11 What-If Preview

**Goal:** Show the effect of a delay before committing to it.

-   Choose a task and a number of days.
-   List the later tasks and milestones that could no longer meet their
    dates, and the people affected.
-   It is a preview: nothing is saved until the user confirms.
-   Tasks without dates are listed separately, not guessed.

### 14.12 Catch-Up Brief

**Goal:** Let someone return after a day or a week and understand what
changed in under a minute.

-   Covers changes since the user's last visit, or a chosen period.
-   Groups them as finished, slipped and why, newly blocked, decisions
    changed, and needs your attention.
-   Built from the activity history with fixed rules, so every line links
    to a real record.

------------------------------------------------------------------------

## 15. Frontend user experience and flows

### 15.1 Application navigation

A possible navigation hierarchy:

``` mermaid
flowchart TD
    A[DevFlow] --> B{Authenticated?}
    B -->|No| C[Login / Register]
    C --> D[Workspace Selection / Onboarding]
    B -->|Yes| D
    D --> E[Workspace Dashboard]
    E --> F[Teams]
    E --> G[Projects]
    E --> H[Analytics]
    E --> I[Decision Log]
    E --> J[Knowledge Hub]
    G --> K[Project Details]
    K --> L[Task List / Board]
    L --> M[Task Details]
    M --> N[Comments]
```

### 15.2 Task lifecycle UI

``` mermaid
stateDiagram-v2
    [*] --> Backlog
    Backlog --> Todo
    Todo --> InProgress
    InProgress --> InReview
    InReview --> Done
    InReview --> InProgress: Changes requested
    InProgress --> Blocked
    Blocked --> InProgress: Blocker resolved
    Done --> [*]
```

> This is a candidate workflow for UI planning. Confirm the exact status
> enum and allowed transitions against the implemented task model before
> using it as a validation contract.

### 15.3 Important frontend states

Every data-driven page should handle:

-   Initial loading
-   Background refetch
-   Empty data
-   Validation errors
-   Permission denied
-   Not found/deleted resource
-   Network/server failure
-   Successful mutation
-   Stale data after mutation

### 15.4 Data mutation flow

``` mermaid
sequenceDiagram
    actor User
    participant UI as React Component
    participant Form as Form/Validation
    participant Query as TanStack Query
    participant API as REST API

    User->>UI: Submit change
    UI->>Form: Validate input
    Form-->>UI: Valid data
    UI->>Query: Run mutation
    Query->>API: Send request
    API-->>Query: Success or error
    alt Success
        Query->>Query: Invalidate relevant queries
        Query-->>UI: Updated server state
        UI-->>User: Show success and updated data
    else Error
        Query-->>UI: Error result
        UI-->>User: Show actionable error
    end
```

------------------------------------------------------------------------

## 16. Search, filtering, sorting, and pagination

Implement shared conventions rather than separate inconsistent
implementations in every module.

### Requirements

-   Search only fields intended to be searchable.
-   Validate and normalize query values.
-   Whitelist filter fields and allowed values.
-   Whitelist sort fields and directions.
-   Enforce maximum page size.
-   Use stable ordering.
-   Apply workspace authorization before returning records.
-   Exclude soft-deleted records by default.
-   Add indexes based on real query patterns.
-   Consider cursor pagination for large/high-churn datasets only when
    justified.

### Frontend behavior

-   Keep filters visible and understandable.
-   Debounce text search where it materially reduces requests.
-   Reset pagination when filters change.
-   Preserve useful filters in the URL when appropriate.
-   Show total/next-page information accurately.

------------------------------------------------------------------------

## 17. Redis caching strategy

Redis is an optimization layer. PostgreSQL remains the source of truth.

### Appropriate initial candidates

-   Workspace/project dashboard aggregates
-   Expensive analytics results
-   Read-heavy data that changes less frequently

### Caching rules

1.  Cache only after measuring or identifying a real expensive read.
2.  Use workspace/resource-scoped keys.
3.  Define TTLs.
4.  Invalidate or update relevant keys after mutations.
5.  Never use cache as authorization proof.
6.  Do not cache secrets or sensitive authentication material casually.
7.  Handle Redis failure gracefully; the application should retain a
    safe database-backed path where feasible.
8.  Avoid caching highly volatile data without a clear consistency
    policy.

### Cache flow

``` mermaid
flowchart TD
    A[Read request] --> B{Cache hit?}
    B -->|Yes| C[Return cached result]
    B -->|No| D[Query PostgreSQL]
    D --> E[Build response]
    E --> F[Store with TTL]
    F --> G[Return response]
    H[Mutation succeeds] --> I[Invalidate related cache keys]
```

------------------------------------------------------------------------

## 18. Security and production hardening

Security work is a planned final backend phase, not optional polish.

### 18.1 Validation

-   Validate all body, path, and query inputs.
-   Reject unknown/unexpected fields where appropriate.
-   Enforce string lengths, enum values, numeric ranges, and date rules.
-   Validate IDs and relationship ownership.
-   Avoid mass assignment of protected fields.

### 18.2 Authorization

-   Review every route.
-   Verify workspace membership and resource ownership.
-   Check role-specific actions.
-   Check active-user enforcement.
-   Prevent insecure direct object reference (IDOR) vulnerabilities.
-   Ensure nested resources belong to the expected parent
    workspace/project/task.

### 18.3 Authentication

-   Review password hashing and credential handling.
-   Review refresh-token storage, rotation, expiry, reuse, and
    revocation.
-   Ensure logout invalidates the relevant session/token.
-   Handle revoked and inactive accounts consistently.
-   Do not expose tokens in logs or error responses.

### 18.4 API reliability

-   Consistent error response format
-   Correct HTTP status codes
-   Pagination and bounded query sizes
-   Transaction boundaries for multi-record writes
-   Safe handling of concurrent updates
-   Query optimization and selective relation loading
-   Logging that is useful but does not leak secrets

### 18.5 Production checklist

-   Environment variables validated at startup
-   Secrets excluded from source control
-   CORS configured for intended origins
-   Secure cookie settings appropriate to deployment
-   Rate limiting on sensitive endpoints where appropriate
-   Database backups and migration procedure documented
-   Health/readiness endpoint
-   Structured logs and error monitoring plan
-   Dependency audit and update policy

------------------------------------------------------------------------

## 19. Testing strategy

Testing should cover business behavior and authorization, not just
whether routes return 200.

### 19.1 Backend tests

-   Unit tests for service business rules
-   Controller/API integration tests
-   DTO validation tests
-   Authentication and refresh-token tests
-   Workspace isolation tests
-   Role and ownership tests
-   Soft-delete tests
-   Pagination/filter/sort tests
-   Transaction and relational-integrity tests
-   Dashboard/analytics calculation tests

**Running the tests:**

-   `npm test` runs the unit tests. No database is needed.
-   `npm run test:e2e` runs the real application against a separate
    database called `devflow_test`. It is created and migrated
    automatically on a local PostgreSQL server.
-   Everything in the test database is deleted before each run. The setup
    refuses any database whose name does not end in `_test`. Set
    `TEST_DATABASE_URL` to use another one, for example on a build
    server.
-   `workspace-access.e2e-spec.ts` reads the list of routes from the API
    description, so new routes are checked for sign-in and workspace
    access automatically. A new route that needs a body must be added to
    its `validBody()` list.

### 19.2 Frontend tests

-   Component behavior
-   Form validation
-   Loading/error/empty states
-   Route protection
-   Role-aware UI behavior
-   Query invalidation after mutations
-   Main user journey tests

### 19.3 End-to-end critical journeys

``` mermaid
flowchart TD
    A[Register/Login] --> B[Create or Select Workspace]
    B --> C[Create Team]
    C --> D[Create Project]
    D --> E[Create Task]
    E --> F[Assign and Update Task]
    F --> G[Add Comment]
    G --> H[View Dashboard]
    H --> I[Review Analytics]
```

### 19.4 Important negative tests

-   Unauthenticated request
-   Inactive user request
-   User from another workspace
-   Member attempting admin-only action
-   Non-author editing a comment
-   Invalid parent/child relationship
-   Invalid enum or malformed ID
-   Oversized page limit
-   Deleted record access
-   Expired/revoked refresh token

------------------------------------------------------------------------

## 20. Development roadmap

Build phase by phase, in this order. A phase is finished only when its
exit criteria are met and its tests pass. Do not start the next phase
before that. Some later modules were built early; their remaining work
stays in the phase shown here.

Status was checked against the code on 2 January 2027.

| Phase | Name | Status |
|---|---|---|
| 0 | Foundation | Done |
| 1 | Users and workspaces | Done |
| 2 | Teams and projects | Done |
| 3 | Tasks, milestones, and history | **Current phase**, partly built |
| 4 | Comments and notifications | Comments built |
| 5 | Dashboard and analytics | Workspace level built |
| 6 | Lists, search, and performance | Partly built |
| 7 | Signature and engineering features | Basic decision log and knowledge hub built |
| 8 | Backend hardening | Started |
| 9 | Frontend | Not started |
| 10 | Integration, testing, and release | Not started |

Items marked **New** were added to the original plan.

### Phase 0 --- Foundation

-   [x] NestJS project, Prisma 7, PostgreSQL, and migrations
-   [x] Environment variable validation
-   [x] Registration, login, refresh, and logout
-   [x] Shared guards and API documentation
-   [x] Clean install, build, and test scripts

**Exit criteria:** The application starts reliably, migrations work, and
authentication is tested. **Met.**

### Phase 1 --- Users and workspaces

-   [x] Current user and profile
-   [x] Inactive users are refused
-   [x] Create, read, update, and delete workspaces
-   [x] Workspace role checks
-   [x] Invite people with an expiring link, and accept an invitation
-   [x] List members, change roles, remove members, and leave
-   [x] Cancel open invitations sent by someone who is removed or loses
    the right to invite
-   [x] **New:** Transfer ownership, so a workspace always has an owner
-   [x] **New:** Replace the account-wide status endpoint with removal
    from the workspace
-   [x] **New:** Change password, which logs out other sessions
-   [x] Allow the slug of a deleted workspace to be reused
-   [x] Tests for roles and cross-workspace access

**Exit criteria:** Two people can work in the same workspace with
different roles, and nobody can reach a workspace they do not belong to.
**Met.**

### Phase 2 --- Teams and projects

-   [x] Teams and team membership
-   [x] Projects, including archive and restore
-   [x] Link projects to teams
-   [x] **New:** Project lead, the person responsible for the outcome
-   [x] Clean up team membership and assignments when someone leaves the
    workspace
-   [x] Clear error when two people create the same team name at once
-   [x] Extend the permission tests to the new project and team rules

**Exit criteria:** A workspace can organize people into teams, and every
project shows who owns it. **Met.**

### Phase 3 --- Tasks, milestones, and history

-   [x] Tasks with assignee, status, priority, dates, and estimates
-   [x] Task dependencies
-   [x] Filtering, sorting, and pagination
-   [ ] Milestones
-   [ ] Detect dependency loops of any length
-   [ ] Agreed status changes, and progress that matches the status
-   [ ] **New:** Mark a task as blocked, with a reason
-   [x] **New:** Task activity history: who changed what, and when
-   [x] **New:** Reason required when a due date moves (section 14.10)

The history must come before Phase 7. Risk, health, Promise History, and
the Catch-Up Brief all depend on it.

**Exit criteria:** A team can run a project from start to finish, and
every important task change is recorded.

### Phase 4 --- Comments and notifications

-   [x] Create, list, read, update, and delete comments
-   [x] Author and admin permissions
-   [ ] **New:** Mention a workspace member in a comment
-   [ ] **New:** In-app notifications for assignments, mentions, and
    unblocked tasks, fetched by normal requests
-   [ ] Tests for comment permissions

**Exit criteria:** Task discussion works, permissions are tested, and
people learn about work that needs them.

### Phase 5 --- Dashboard and analytics

-   [x] Workspace dashboard
-   [x] Workspace analytics and member workload
-   [ ] Project dashboard and project analytics
-   [ ] Use one definition of overdue everywhere
-   [ ] Tests that compare the numbers with the underlying records

**Exit criteria:** Every dashboard number matches the records behind it.

### Phase 6 --- Lists, search, and performance

-   [x] Pagination for teams, projects, tasks, and comments
-   [ ] Pagination for decision logs and knowledge articles
-   [ ] One list response shape across the API
-   [ ] Search for projects, decisions, and knowledge articles
-   [ ] Review slow queries and indexes
-   [ ] Redis, only where a measured query needs it

**Exit criteria:** Lists behave the same way everywhere and stay fast as
data grows.

### Phase 7 --- Signature and engineering features

Build in this order, because later items use earlier ones:

1.  Blocker Impact
2.  Promise History view
3.  Project Risk Score
4.  Workload Balance
5.  Decision Impact
6.  What-If Preview
7.  Catch-Up Brief
8.  Engineering Health Score
9.  Task Dependency Graph data
10. Feature Readiness Score

The basic decision log and knowledge hub are already built.

**Exit criteria:** Every score and warning shows the records that caused
it, and its calculation is tested.

### Phase 8 --- Backend hardening

-   [x] Access and refresh token checks
-   [ ] Written permission table, reviewed against every route
-   [ ] Rate limiting on login, registration, invitations, and password
    changes
-   [ ] Decide whether signing out should also end access tokens at once
    (today they work until they expire, 15 minutes by default)
-   [ ] One error response format
-   [ ] Email verification and password reset
-   [ ] Validation and query review
-   [ ] Safe handling of two people editing the same record
-   [ ] Regression tests for security-sensitive flows

**Exit criteria:** No known critical access gaps, and predictable errors.

### Phase 9 --- Frontend

1.  App shell, routing, providers, and API client
2.  Login, registration, and profile
3.  Workspace setup, invitations, and members
4.  Teams and projects
5.  Tasks, milestones, and dependencies
6.  Comments and notifications
7.  Dashboard and analytics
8.  Signature features
9.  Settings and role-aware screens
10. **New:** Sample project, so a new user sees the value immediately

**Exit criteria:** The main journeys work end to end, with loading,
empty, error, and permission states.

### Phase 10 --- Integration, testing, and release

-   [ ] End-to-end tests
-   [ ] Responsive, accessibility, and performance review
-   [ ] Automated checks on every push
-   [ ] Deployment, backup, and rollback steps
-   [ ] User documentation
-   [ ] **New:** Trial with a few real teams, noting which signature
    features they return to

**Exit criteria:** The app is deployed, can be recovered, and has been
used by people outside the project.

------------------------------------------------------------------------

## 21. Definition of done

A feature is not complete merely because its endpoint or UI exists.

A feature is done when:

-   Requirements and permissions are clear.
-   DTO/input validation exists.
-   Backend business rules are implemented.
-   Workspace/resource ownership is checked.
-   Database constraints and indexes are appropriate.
-   Success and error responses are consistent.
-   Unit/integration tests cover normal and negative paths.
-   Frontend loading, empty, success, and error states exist.
-   Relevant queries are invalidated after mutations.
-   No secrets or sensitive data leak.
-   API and developer documentation are updated.
-   Manual testing is recorded.

------------------------------------------------------------------------

## 22. Engineering conventions

### Backend

-   Keep controllers thin.
-   Keep business logic in services.
-   Use DTOs for input validation.
-   Avoid duplicating authorization logic; centralize common checks
    where practical.
-   Use transactions for related writes.
-   Select only necessary database fields.
-   Avoid N+1 queries.
-   Use explicit service methods and meaningful names.
-   Do not expose Prisma records blindly as public API responses.
-   Keep generated Prisma output outside `src`, as currently structured.

### Frontend

-   Use feature-based organization.
-   Reuse UI primitives.
-   Keep API calls in a clear API layer.
-   Use TanStack Query for server state.
-   Keep forms controlled and validated.
-   Avoid large components that combine data fetching, permissions,
    forms, and rendering.
-   Use consistent toast/error behavior.
-   Ensure keyboard and responsive usability.

### Git workflow

Use descriptive branch names in the established pattern:

``` text
feat/short-kebab-description
fix/short-kebab-description
chore/short-kebab-description
refactor/short-kebab-description
docs/short-kebab-description
```

Keep commits focused and understandable. No commitlint requirement has
been established.

------------------------------------------------------------------------

## 23. Deployment and operations

Deployment provider and final hosting topology are not locked in by this
guide. Keep the application portable and avoid coupling business logic
to a specific provider.

### Deployment components

-   React frontend static/build hosting
-   NestJS API hosting
-   Managed PostgreSQL or a securely operated PostgreSQL instance
-   Redis service
-   Environment-specific secrets/configuration
-   CI checks and deployment workflow

### Environment configuration

Variables the backend uses:

``` text
PORT
NODE_ENV
API_PREFIX
API_VERSION
FRONTEND_URL
DATABASE_URL
JWT_ACCESS_SECRET
JWT_ACCESS_EXPIRES_IN
JWT_REFRESH_SECRET
JWT_REFRESH_EXPIRES_IN
JWT_REFRESH_COOKIE_NAME
```

`TEST_DATABASE_URL` is optional and used only by the end-to-end tests.

These match `backend/.env.example` and are validated at startup in
`app.module.ts`. Both JWT secrets need at least 32 characters. Never
commit real values.

### Setting up a fresh clone

Run from the backend repository root, after creating `.env`:

``` text
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
```

`prisma generate` is required because the generated client is not
committed.

### Release process

``` mermaid
flowchart TD
    A[Developer creates feature branch] --> B[Implement feature]
    B --> C[Run lint and type checks]
    C --> D[Run unit and integration tests]
    D --> E{Checks pass?}
    E -->|No| B
    E -->|Yes| F[Review and merge]
    F --> G[Build application]
    G --> H[Apply reviewed database migrations]
    H --> I[Deploy backend and frontend]
    I --> J[Smoke test critical journeys]
    J --> K{Healthy?}
    K -->|Yes| L[Release]
    K -->|No| M[Rollback / investigate]
```

Database migrations should be reviewed before production application. Do
not use development-only destructive migration commands in production.

------------------------------------------------------------------------

## 24. Risks and decisions still to finalize

The following need explicit decisions during implementation rather than
silent assumptions:

1.  Whether invitation links are also sent by email (the link workflow
    itself is decided; see section 13.2).
2.  Final role/permission matrix for every module.
3.  Exact task status and transition rules.
4.  Exact dependency types and cycle policy.
5.  Whether effort estimates are part of task workload calculations.
6.  Formula, weights, and time windows for engineering/risk scores.
7.  Decision Log status model and relation scope.
8.  Knowledge Hub content format, permissions, and search behavior.
9.  Feature Readiness checklist configurability.
10. Final API response envelope and error code conventions if not
    already standardized.
11. Final frontend component/chart library choices based on the existing
    repository.
12. Hosting provider and production topology.
13. Email provider, needed for email verification and password reset.
14. How long activity history and old notifications are kept.

These are open design items, not reasons to block already-defined core
modules.

------------------------------------------------------------------------

## 25. Current progress snapshot

Last checked against the code: **2 January 2027**. Update this section
with every code change.

**Current phase: Phase 3, tasks, milestones, and history.** Phases 0 to 2
are done. The checklist is in section 20.

### 25.1 Status by area

| Area | Status |
|---|---|
| Project structure, Prisma 7, PostgreSQL | Done |
| Authentication | Done: login, refresh-token rotation, logout, logout from all sessions, change password |
| Users and profile | Done |
| Workspaces | Done, including invitations, members, and ownership transfer |
| Teams | Done, with paginated lists |
| Projects | Done, including lead, linked teams, archive, and restore |
| Tasks and dependencies | Done; only direct dependency loops are blocked |
| Milestones | Not started |
| Comments | Done |
| Dashboard | Done for workspaces; no project dashboard |
| Analytics | Done for workspaces, including member workload; no project analytics |
| Decision log | Done: basic create, read, update, delete |
| Knowledge hub | Done: basic create, read, update, delete; no search |
| Search, filter, sort | Tasks support all three; projects filter by status, team, and lead |
| API documentation | Swagger UI at `/docs`; few request and response details yet |
| Automated tests | 39 unit tests and 51 end-to-end tests, covering sign-in, workspace access, roles, membership, projects, and task history |
| Task activity history | Done, including reasons for moved due dates |
| Notifications | Not started |
| Signature features | Not started |
| Redis | Not started |
| Health, risk, and readiness scores | Not started |
| Task dependency graph | API data exists; no graph view |
| Backend hardening | In progress |
| Frontend | Not started |
| CI and deployment | Not started |

### 25.2 Known issues

1.  Longer task dependency loops, such as A → B → C → A, are not
    detected.
2.  Decision log and knowledge lists are not paginated.
3.  Member workload in analytics counts a task due today as overdue.
4.  Only the author can edit or delete a decision log, so nobody can
    once the author has left the workspace.

### 25.3 Recent changes

**2 January 2027**

-   Phase 3: added the task history and required reasons for moved due
    dates, with the `add_task_activity` migration. The history of
    existing tasks starts with who created them; earlier changes were
    never recorded.
-   Phase 3: tasks and projects refuse dates that do not exist. 30
    February used to be saved as 2 March.
-   Phase 3: clearing a required task field, such as the title, or adding
    the same dependency twice at once, gives a clear error instead of a
    server error.
-   **Phase 2 completed.**
-   Phase 2: added a lead and linked teams to projects, with filters for
    both and the `add_project_lead_and_teams` migration. Existing
    projects are led by the person who created them.
-   Phase 2: project task counts no longer include deleted tasks, and
    duplicate team names created at the same moment give a clear error.
-   **Phase 1 completed.**
-   Phase 1: the slug of a deleted workspace can be used again. Creating
    a project that reuses a deleted project's name no longer causes a
    server error when the name is also taken by a live project.
-   Phase 1: added permanent tests for workspace access, roles, and
    membership, running on a separate `devflow_test` database.
-   Phase 1: added change password. It cancels every session and keeps
    the current device signed in with a new one.
-   Phase 1: removed the endpoint that let a workspace admin switch off a
    member's whole account.
-   Phase 1: added member management: list, change role, remove, leave,
    and transfer ownership. Leaving also cleans up teams, unfinished
    tasks, and sent invitations.
-   Phase 1: added workspace invitations, with the
    `add_workspace_invitations` migration, unit tests, and a check of the
    full flow against a temporary database.
-   Turned the roadmap into a phase checklist with a status for each
    phase, and added the missing pieces to the phases they belong to.
-   Added the product positioning and five signature features.
-   Fixed the refresh cookie path to match the real auth routes
    (`/api/v1/auth`), so sessions can be refreshed and logout revokes
    them. Added tests that cover login, refresh, and logout.
-   Fixed the `test:watch`, `test:cov`, and `test:debug` scripts.
-   Fixed `npm run start:prod` to run `dist/src/main`, where the build
    puts the app.
-   Fixed `npm run test:e2e` by turning on Jest's ES module support.
-   Moved this guide into the backend repository.
-   Declared `@nestjs/config`, `class-transformer`, `class-validator`,
    `dotenv`, `helmet`, and `joi` in `backend/package.json`. A clean
    install and build now works without the parent folder.
-   Fixed the three type errors in the teams unit test and the
    end-to-end test.
-   Stopped admins from changing an owner's active status, and rejected
    status changes in deleted workspaces.
-   Limited dependency reads and removal to active tasks in the same
    project.
-   Added ID validation to workspace, team, project, and task routes.
-   Added pagination to team and team member lists, and added Swagger.

------------------------------------------------------------------------

## 26. Recommended immediate next steps

Task history and due date reasons are done. Finish Phase 3 in this order:

1.  Blocked tasks: mark a task as blocked with a reason, and clear it
    when the work can continue.
2.  Status and progress rules, so a finished task is always at 100%.
3.  Milestones.
4.  Detect dependency loops of any length.

Then check the Phase 3 exit criteria and move to Phase 4.

------------------------------------------------------------------------

## 27. Product north star

DevFlow should make software teams better at **understanding work,
coordinating execution, and identifying delivery risk early**.

The product should not become a generic task CRUD demo with decorative
charts. Every feature should connect to a real team workflow:

-   Tasks represent work.
-   Projects organize outcomes.
-   Teams organize contributors.
-   Comments support collaboration.
-   Dashboards explain current execution.
-   Analytics reveal patterns and risk.
-   Dependencies explain blockers.
-   Decision Logs preserve rationale.
-   The Knowledge Hub preserves reusable context.
-   Feature Readiness helps teams assess release preparedness.
-   Signature features connect a change to the people and work it
    affects.

**Build the core correctly, make the data trustworthy, then make the
insights valuable.**

------------------------------------------------------------------------

## Appendix A --- Core flow at a glance

``` mermaid
flowchart TD
    A[User] --> B[Authentication]
    B --> C[Workspace]
    C --> D[Members and Roles]
    C --> E[Teams]
    C --> F[Projects]
    E --> F
    F --> G[Tasks and Milestones]
    G --> H[Assignments and Status]
    G --> I[Comments]
    G --> J[Dependencies]
    F --> K[Dashboard]
    C --> L[Analytics]
    K --> L
    L --> M[Engineering Health]
    L --> N[Workload Balance]
    L --> O[Project Risk]
    C --> P[Decision Log]
    C --> Q[Knowledge Hub]
    F --> R[Feature Readiness]
```

## Appendix B --- Key principles to preserve

1.  One modular monolith; no premature microservices.
2.  PostgreSQL is the source of truth.
3.  Prisma 7 conventions must be followed.
4.  Workspace isolation and backend authorization are mandatory.
5.  Redis is for measured optimization, not correctness.
6.  Dashboard and analytics must be based on transparent definitions.
7.  Build only agreed features; avoid scope creep.
8.  Finish the backend foundation and hardening before broad frontend
    integration.
9.  Every feature must have normal-path and negative-path tests.
10. Keep this document aligned with actual code and decisions as the
    project evolves.
