import test from "node:test";
import assert from "node:assert/strict";

import taskRouter, {
    TASK_DEPENDENCY_WRITE_ROLES,
} from "../routes/taskRoutes.js";
import { buildActiveProjectScope } from "../services/taskDependencyService.js";


test("dependency writes allow owners, admins, and members but not viewers", () => {
    assert.deepEqual(TASK_DEPENDENCY_WRITE_ROLES, ["owner", "admin", "member"]);
    assert.equal(TASK_DEPENDENCY_WRITE_ROLES.includes("viewer"), false);
});


test("dedicated dependency replacement route is registered as PATCH", () => {
    const dependencyRoute = taskRouter.stack.find(
        (layer) => layer.route?.path === "/:workspaceId/:projectId/:taskId/dependencies"
    );

    assert.ok(dependencyRoute);
    assert.equal(dependencyRoute.route.methods.patch, true);
    assert.equal(dependencyRoute.route.stack.length, 7);
});


test("active project scope always binds project and workspace ids", () => {
    assert.deepEqual(
        buildActiveProjectScope("workspace-1", "project-1"),
        {
            _id: "project-1",
            workspace: "workspace-1",
            isArchived: false,
        }
    );
});
