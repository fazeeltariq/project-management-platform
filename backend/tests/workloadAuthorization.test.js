import test from "node:test";
import assert from "node:assert/strict";

import { ProjectMember } from "../models/projectMemberModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { requireProjectMember } from "../middleware/projectMiddleware.js";
import { requireWorkspaceRole } from "../middleware/roleMiddleware.js";
import {
    CAPACITY_WRITE_ROLES,
    WORKSPACE_WORKLOAD_READ_ROLES,
} from "../routes/workSpaceRoutes.js";
import { PROJECT_WORKLOAD_READ_ROLES } from "../routes/projectRoutes.js";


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


test("ordinary member cannot change capacity", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "member",
        workspace: "workspace-1",
    }));

    await assert.rejects(
        invokeMiddleware(
            requireWorkspaceRole(...CAPACITY_WRITE_ROLES),
            {
                params: { workspaceId: "workspace-1" },
                user: { _id: "user-1" },
            }
        ),
        (error) => error.statusCode === 403
    );
});


test("admin may change capacity and read workspace workload", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "admin",
        workspace: "workspace-1",
    }));

    await assert.doesNotReject(invokeMiddleware(
        requireWorkspaceRole(...CAPACITY_WRITE_ROLES),
        {
            params: { workspaceId: "workspace-1" },
            user: { _id: "user-1" },
        }
    ));

    await assert.doesNotReject(invokeMiddleware(
        requireWorkspaceRole(...WORKSPACE_WORKLOAD_READ_ROLES),
        {
            params: { workspaceId: "workspace-1" },
            user: { _id: "user-1" },
        }
    ));
});


test("viewer can read project workload only with project membership", async (context) => {
    context.mock.method(WorkspaceMember, "findOne", async () => ({
        role: "viewer",
        workspace: "workspace-1",
    }));
    context.mock.method(ProjectMember, "findOne", async () => ({
        project: "project-1",
        user: "user-1",
    }));

    const req = await invokeMiddleware(
        requireWorkspaceRole(...PROJECT_WORKLOAD_READ_ROLES),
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


test("viewer without project membership cannot read project workload", async (context) => {
    context.mock.method(ProjectMember, "findOne", async () => null);

    await assert.rejects(
        invokeMiddleware(requireProjectMember, {
            params: { projectId: "project-1" },
            user: { _id: "user-1" },
            workspaceMembership: { role: "viewer" },
        }),
        (error) => error.statusCode === 403
    );
});
