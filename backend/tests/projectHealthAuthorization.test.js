import test from "node:test";
import assert from "node:assert/strict";

import { ProjectMember } from "../models/projectMemberModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import projectRouter, {
    PROJECT_HEALTH_READ_ROLES,
} from "../routes/projectRoutes.js";


const invokeMiddleware = (middleware, req) => new Promise((resolve, reject) => {
    let settled = false;
    const next = (error) => {
        if (settled) {
            return;
        }

        settled = true;
        error ? reject(error) : resolve(req);
    };

    middleware(req, {}, next);
    setTimeout(() => {
        if (!settled) {
            settled = true;
            reject(new Error("Middleware did not finish."));
        }
    }, 100);
});


test("health endpoint is the only health route and accepts GET", () => {
    const healthRoutes = projectRouter.stack.filter(
        (layer) => layer.route?.path === "/:workspaceId/:projectId/health"
    );

    assert.equal(healthRoutes.length, 1);
    assert.equal(healthRoutes[0].route.methods.get, true);
    assert.deepEqual(PROJECT_HEALTH_READ_ROLES, [
        "owner", "admin", "member", "viewer",
    ]);
});


test("viewer may read health only when both memberships exist", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "viewer",
        workspace: "workspace-1",
    }));
    context.mock.method(ProjectMember, "findOne", async () => ({
        project: "project-1",
        user: "user-1",
    }));
    const req = await invokeMiddleware(
        requireWorkspaceRole(...PROJECT_HEALTH_READ_ROLES),
        {
            params: {
                workspaceId: "workspace-1",
                projectId: "project-1",
            },
            user: { _id: "user-1" },
        }
    );

    await assert.doesNotReject(invokeMiddleware(requireProjectMember, req));
});


test("non-member cannot read project health", async (context) => {
    context.mock.method(ProjectMember, "findOne", async () => null);

    await assert.rejects(
        invokeMiddleware(requireProjectMember, {
            params: { projectId: "project-1" },
            user: { _id: "user-1" },
            workspaceMembership: { role: "member" },
        }),
        (error) => error.statusCode === 403
    );
});


test("workspace outsiders cannot read project health", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => null);

    await assert.rejects(
        invokeMiddleware(
            requireWorkspaceRole(...PROJECT_HEALTH_READ_ROLES),
            {
                params: {
                    workspaceId: "workspace-1",
                    projectId: "project-1",
                },
                user: { _id: "outsider" },
            }
        ),
        (error) => error.statusCode === 403
    );
});


test("workspace owner bypasses explicit project membership", async () => {
    await assert.doesNotReject(invokeMiddleware(requireProjectMember, {
        params: { projectId: "project-1" },
        user: { _id: "owner" },
        workspaceMembership: { role: "owner" },
    }));
});
