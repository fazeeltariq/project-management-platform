# ResOps project-management frontend

React/Vite client for the existing Express/MongoDB project-management API.

## Run locally

1. Start MongoDB.
2. In `backend`, run `npm install` and `npm run dev`.
3. In `frontend`, run `npm install` and `npm run dev`.
4. Open `http://localhost:5173`.

The API URL is configured in `.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api
```

For a deployed frontend, set the backend `FRONTEND_ORIGINS` environment variable to a comma-separated allowlist of credentialed client origins.

## Quality checks

```bash
npm run lint
npm run build
```

## Main application areas

- Authentication, workspaces, invitations, members, roles, and workload
- Projects, project membership, tasks, comments, activity, milestones, and dependencies
- Project health with deterministic evidence and signals
- Shared resources, allocations, and capacity-conflict evidence
- Onboarding templates and member process progress
- Owner/admin workspace operations dashboard
