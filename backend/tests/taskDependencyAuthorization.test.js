import test from "node:test";
import assert from "node:assert/strict";

import { ProjectMember } from "../models/projectMemberModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import { TASK_DEPENDENCY_WRITE_ROLES } from "../routes/taskRoutes.js";


const invokeMiddleware = (middleware, req) => new Promise((resolve, reject) => {
    let settled = false;

    const next = (error) => {
        if (settled) {
            return;
        }

        settled = true;

        if (error) {
            reject(error);
        } else {
            resolve(req);
        }
    };

    middleware(req, {}, next);

    setTimeout(() => {
        if (!settled) {
            settled = true;
            reject(new Error("Middleware did not finish."));
        }
    }, 100);
});


test("viewer is rejected by dependency write role middleware", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "viewer",
        workspace: "workspace-1",
    }));

    const middleware = requireWorkspaceRole(...TASK_DEPENDENCY_WRITE_ROLES);

    await assert.rejects(
        invokeMiddleware(middleware, {
            params: { workspaceId: "workspace-1" },
            user: { _id: "user-1" },
        }),
        (error) => error.statusCode === 403
    );
});


test("member passes dependency write role middleware", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "member",
        workspace: "workspace-1",
    }));

    const middleware = requireWorkspaceRole(...TASK_DEPENDENCY_WRITE_ROLES);
    const req = await invokeMiddleware(middleware, {
        params: { workspaceId: "workspace-1" },
        user: { _id: "user-1" },
    });

    assert.equal(req.workspaceMembership.role, "member");
});


test("ordinary workspace member must also belong to the project", async (context) => {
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


test("project member passes project access middleware", async (context) => {
    context.mock.method(ProjectMember, "findOne", async () => ({
        project: "project-1",
        user: "user-1",
    }));

    const req = await invokeMiddleware(requireProjectMember, {
        params: { projectId: "project-1" },
        user: { _id: "user-1" },
        workspaceMembership: { role: "member" },
    });

    assert.equal(req.projectMembership.project, "project-1");
});
