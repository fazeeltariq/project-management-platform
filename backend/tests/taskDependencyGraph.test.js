import test from "node:test";
import assert from "node:assert/strict";

import {
    buildDependencyAdjacency,
    findDependencyCycle,
    validateDependencyReferences,
} from "../services/taskDependencyService.js";


const projectId = "project-1";

const task = ({
    _id,
    project = projectId,
    status = "todo",
    isArchived = false,
    dependsOn = [],
}) => ({
    _id,
    project,
    title: _id,
    status,
    isArchived,
    dependsOn,
});


test("same-project active dependency references are accepted", () => {
    const dependencies = validateDependencyReferences({
        projectId,
        taskId: "task-a",
        dependencyIds: ["task-b"],
        dependencyTasks: [task({ _id: "task-b" })],
    });

    assert.equal(dependencies.length, 1);
    assert.equal(dependencies[0]._id, "task-b");
});


test("self-dependencies are rejected", () => {
    assert.throws(
        () => validateDependencyReferences({
            projectId,
            taskId: "task-a",
            dependencyIds: ["task-a"],
            dependencyTasks: [task({ _id: "task-a" })],
        }),
        (error) => error.statusCode === 400 && /itself/.test(error.message)
    );
});


test("cross-project and archived dependency references are rejected", () => {
    for (const dependencyTask of [
        task({ _id: "task-b", project: "project-2" }),
        task({ _id: "task-b", isArchived: true }),
    ]) {
        assert.throws(
            () => validateDependencyReferences({
                projectId,
                taskId: "task-a",
                dependencyIds: ["task-b"],
                dependencyTasks: [dependencyTask],
            }),
            (error) => error.statusCode === 400 && /same project/.test(error.message)
        );
    }
});


test("duplicate dependency references are rejected defensively", () => {
    assert.throws(
        () => validateDependencyReferences({
            projectId,
            taskId: "task-a",
            dependencyIds: ["task-b", "task-b"],
            dependencyTasks: [task({ _id: "task-b" })],
        }),
        (error) => error.statusCode === 400 && /unique/.test(error.message)
    );
});


test("two-task dependency cycle is detected", () => {
    const adjacency = buildDependencyAdjacency([
        task({ _id: "task-a" }),
        task({ _id: "task-b", dependsOn: ["task-a"] }),
    ]);

    const cycle = findDependencyCycle({
        taskId: "task-a",
        proposedDependencyIds: ["task-b"],
        adjacency,
    });

    assert.deepEqual(cycle, ["task-a", "task-b", "task-a"]);
});


test("long dependency cycle is detected", () => {
    const adjacency = buildDependencyAdjacency([
        task({ _id: "task-a" }),
        task({ _id: "task-b", dependsOn: ["task-c"] }),
        task({ _id: "task-c", dependsOn: ["task-a"] }),
    ]);

    const cycle = findDependencyCycle({
        taskId: "task-a",
        proposedDependencyIds: ["task-b"],
        adjacency,
    });

    assert.deepEqual(cycle, ["task-a", "task-b", "task-c", "task-a"]);
});


test("valid linear and diamond dependency graphs are accepted", () => {
    const adjacency = buildDependencyAdjacency([
        task({ _id: "task-a" }),
        task({ _id: "task-b", dependsOn: ["task-d"] }),
        task({ _id: "task-c", dependsOn: ["task-d"] }),
        task({ _id: "task-d" }),
    ]);

    const cycle = findDependencyCycle({
        taskId: "task-a",
        proposedDependencyIds: ["task-b", "task-c"],
        adjacency,
    });

    assert.equal(cycle, null);
});
