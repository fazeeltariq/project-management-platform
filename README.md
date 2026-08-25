# Project Management Platform

A full-stack project management and team collaboration platform built with **React, Node.js, Express, and MongoDB**.

The platform provides structured workspace and project management with role-based access control, task collaboration, resource allocation, onboarding workflows, activity tracking, and operational dashboards.

It is designed around a multi-workspace architecture where users can collaborate on projects while permissions and business rules are enforced at the backend.

---

## Features

### Workspace Management

Workspaces provide the main organizational boundary of the platform.

The system supports:

- Workspace creation and management
- Workspace membership
- Member roles and permissions
- Pending invitations
- Workspace-level access control
- Member management

Users and workspace memberships are modeled separately, allowing a user to participate in multiple workspaces with different roles.

---

### Role-Based Access Control

The platform implements role-based permissions for workspace operations.

Different roles can control capabilities such as:

- Managing workspace members
- Creating projects
- Managing projects
- Creating and updating tasks
- Commenting on tasks
- Managing resources
- Viewing workspace information

Authorization is enforced by backend middleware and business logic rather than relying on frontend restrictions.

---

## Project Management

Each workspace can contain multiple projects.

Projects support information such as:

- Name
- Description
- Status
- Start date
- Due date
- Creator
- Workspace ownership
- Archival state

Example hierarchy:

```text
Workspace
    │
    ├── Project A
    │      ├── Tasks
    │      ├── Comments
    │      └── Activity
    │
    └── Project B
           ├── Tasks
           ├── Comments
           └── Activity
```

Project operations are scoped to their parent workspace.

---

## Task Management

Projects contain tasks representing units of work.

The task system supports workflows around:

- Task creation
- Task updates
- Status management
- Assignment
- Project membership validation
- Due dates
- Task collaboration

Backend rules ensure that users cannot access or modify tasks outside the appropriate workspace and project context.

---

## Task Comments & Collaboration

Project members can communicate directly through task comments.

The comment system supports:

- Creating comments
- Editing comments
- Deleting comments
- Task-specific discussions
- Comment ownership
- Permission-aware operations

Comments are scoped through:

```text
Workspace
    ↓
Project
    ↓
Task
    ↓
Comment
```

Authorization rules ensure that only permitted project members can participate in discussions.

---

## Activity Tracking

Important operations can be recorded as activity logs.

Activity tracking provides visibility into actions performed across the workspace and its projects.

This can be used to track events such as:

```text
Project Created
Task Created
Task Updated
Task Status Changed
Comment Added
Member Changes
Resource Changes
```

Activity logs provide an audit-style history of important collaboration events.

---

## Resource Management

The platform includes resource management for planning shared workspace resources.

Resources can represent items such as:

- Devices
- Rooms
- Equipment
- Other limited-capacity resources

Resources contain availability and capacity information that can be used when creating allocations.

---

## Resource Allocation

Resources can be allocated for specific time windows.

The backend performs conflict detection before accepting allocations.

Conceptually:

```text
Requested Allocation
        ↓
Resource Lookup
        ↓
Availability Check
        ↓
Time-Window Conflict Detection
        ↓
Capacity Validation
        ↓
Allocation
```

The allocation engine uses time-window rules to determine whether requested resources conflict with existing allocations.

This allows the platform to detect situations where resource demand exceeds available capacity.

---

## Resource Conflict Analysis

The system can expose information such as:

```text
totalResources
availableResources
maintenanceResources
unavailableResources
allocationsInWindow
conflictingResources
conflictingAllocations
conflictWindowCount
maximumExcessQuantity
```

Conflict information can identify:

- The affected resource
- Resource capacity
- Conflicting allocations
- Conflict reasons
- Maximum excess quantity
- Number of affected allocations
- Next conflict time

This provides operational visibility beyond basic CRUD resource management.

---

## Onboarding Workflows

The platform includes structured onboarding functionality for workspace members.

Onboarding can track:

- Active onboarding templates
- Template versions
- Member onboarding processes
- Individual onboarding steps
- Completion progress
- Overdue processes
- Overdue steps

Example:

```text
Onboarding Template
        ↓
Member Onboarding Process
        ↓
Step 1
        ↓
Step 2
        ↓
Step 3
        ↓
Completed
```

Onboarding progress can be summarized at the workspace level.

---

## Dashboard & Operational Insights

Workspace information can be aggregated into dashboard-style summaries.

Examples include:

### Resource Summary

```text
Available Resources
Maintenance Resources
Unavailable Resources
Current Allocations
Resource Conflicts
```

### Onboarding Summary

```text
Total Processes
In-Progress Processes
Completed Processes
Overdue Processes
Overdue Steps
Average Completion
Members Missing Onboarding
```

These summaries turn operational records into information that can be displayed directly in the frontend dashboard.

---

## Authentication

The backend uses JWT-based authentication.

The authentication architecture supports:

```text
Login
  ↓
Access Token
  ↓
Protected API Requests

Refresh Token
  ↓
Refresh Endpoint
  ↓
New Access Token
```

Protected routes verify authentication before workspace-level authorization is evaluated.

---

## Backend Architecture

The backend follows a layered Express architecture.

```text
Client
   ↓
Express Routes
   ↓
Authentication Middleware
   ↓
Authorization Middleware
   ↓
Validation
   ↓
Controllers
   ↓
Business Logic
   ↓
Mongoose Models
   ↓
MongoDB
```

Workspace and project IDs in nested routes provide explicit resource boundaries for authorization checks.

---

## Data Model

The application uses MongoDB with Mongoose.

Core entities include concepts such as:

```text
User
  │
  └── WorkspaceMember
            │
            ▼
        Workspace
            │
            ├── Projects
            │      │
            │      └── Tasks
            │             │
            │             └── Comments
            │
            ├── Resources
            │      │
            │      └── Allocations
            │
            └── Onboarding
```

Separating workspace membership from the user model allows membership-specific roles and permissions to remain scoped to each workspace.

---

## Tech Stack

### Frontend

- React
- Tailwind CSS
- Axios
- Vite

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- Zod

### Authentication & Security

- JSON Web Tokens
- Access and refresh tokens
- Password hashing
- Role-based authorization
- Request validation
- Protected routes

---

## Project Structure

A simplified project structure:

```text
project-management-platform/
│
├── backend/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── validation/
│   ├── utils/
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── api/
│   │   └── ...
│   ├── package.json
│   └── vite.config.js
│
└── README.md
```

The exact directory structure may vary as the application evolves.

---

## Environment Variables

Create a `.env` file inside the backend directory.

Example:

```env
PORT=4000

MONGODB_URI=your_mongodb_connection_string

JWT_ACCESS_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_refresh_token_secret
```

Never commit real credentials or `.env` files to GitHub.

For the frontend, configure the backend API URL:

```env
VITE_API_BASE_URL=http://localhost:4000/api
```

---

## Running Locally

### Backend

Move into the backend:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

---

### Frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

---

## Security & Authorization Design

The project follows several important backend principles:

- Authentication is separate from authorization.
- Workspace membership determines workspace access.
- Project and task operations are validated against their parent resources.
- Role permissions are enforced server-side.
- Users cannot rely on frontend restrictions to access protected operations.
- Resource allocations are validated before persistence.
- Nested resources are checked against their workspace/project boundaries.

---

## Current Limitations

- Email-based invitations may require an external email provider and domain configuration.
- Real-time collaboration using WebSockets is not currently included.
- Notifications may be limited to in-application workflows.
- Resource conflict analysis is designed for the current allocation model rather than large-scale scheduling optimization.
- The application is intended as a portfolio-scale project rather than a replacement for enterprise systems such as Jira.

---

## Future Improvements

Potential extensions include:

- Real-time notifications
- WebSocket-based collaboration
- Email invitations
- File attachments
- Advanced project analytics
- Calendar views
- Kanban boards
- Search and filtering improvements
- Deployment and monitoring
- Automated testing expansion

---

## Project Purpose

This project was built to explore backend engineering beyond basic CRUD applications.

It demonstrates practical implementation of:

- REST API architecture
- MongoDB data modeling
- Multi-workspace systems
- Role-based access control
- Authentication and authorization
- Nested resource authorization
- Project and task management
- Collaboration workflows
- Resource allocation
- Time-window conflict detection
- Activity logging
- Structured onboarding workflows
- Operational dashboard aggregation
- Full-stack application development

The main focus is building a backend where permissions, relationships, resource constraints, and business rules are enforced consistently across interconnected features.
