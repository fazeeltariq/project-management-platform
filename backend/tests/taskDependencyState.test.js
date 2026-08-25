import test from "node:test";
import assert from "node:assert/strict";

import mongoose from "mongoose";

import { Task } from "../models/taskModel.js";
import { calculateMilestoneProgress } from "../services/milestoneProgress.js";
import {
    assertCompletedTaskCanUseDependencies,
    assertTaskCanBeCompleted,
    assertTaskCanBeReopened,
    deriveTaskDependencyState,
} from "../services/taskDependencyService.js";
import {
    createTaskSchema,
    replaceTaskDependenciesSchema,
} from "../validations/taskValidation.js";


const dependency = ({
    _id,
    status = "todo",
    isArchived = false,
}) => ({
    _id,
    title: _id,
    status,
    isArchived,
});


test("legacy tasks default to an empty dependency list", () => {
    const task = new Task({
        project: new mongoose.Types.ObjectId(),
        title: "Legacy task",
        createdBy: new mongoose.Types.ObjectId(),
    });

    assert.deepEqual(task.dependsOn, []);
    assert.equal(createTaskSchema.safeParse({ title: "Legacy task" }).success, true);
});


test("dependency request validation rejects invalid and duplicate ids", () => {
    const dependencyId = new mongoose.Types.ObjectId().toString();

    assert.equal(
        replaceTaskDependenciesSchema.safeParse({ dependsOn: [dependencyId] }).success,
        true
    );
    assert.equal(
        replaceTaskDependenciesSchema.safeParse({ dependsOn: [] }).success,
        true
    );
    assert.equal(
        replaceTaskDependenciesSchema.safeParse({ dependsOn: ["invalid"] }).success,
        false
    );
    assert.equal(
        replaceTaskDependenciesSchema.safeParse({
            dependsOn: [dependencyId, dependencyId],
        }).success,
        false
    );
});


test("blocked state contains only active unfinished dependencies", () => {
    const state = deriveTaskDependencyState(
        { _id: "task-a", title: "Dependent", status: "in_progress" },
        [
            dependency({ _id: "task-b", status: "completed" }),
            dependency({ _id: "task-c", status: "in_progress" }),
            dependency({ _id: "task-d", isArchived: true }),
        ]
    );

    assert.equal(state.isBlocked, true);
    assert.deepEqual(state.dependsOn.map((item) => item._id), ["task-b", "task-c"]);
    assert.deepEqual(state.blockedBy.map((item) => item._id), ["task-c"]);
});


test("completing the last dependency naturally recalculates unblocked state", () => {
    const targetTask = { _id: "task-a", title: "Dependent", status: "in_progress" };
    const prerequisite = dependency({ _id: "task-b", status: "in_progress" });

    const blocked = deriveTaskDependencyState(targetTask, [prerequisite]);

    prerequisite.status = "completed";

    const unblocked = deriveTaskDependencyState(targetTask, [prerequisite]);

    assert.equal(blocked.isBlocked, true);
    assert.equal(unblocked.isBlocked, false);
    assert.deepEqual(unblocked.blockedBy, []);
});


test("blocked task may be in progress but cannot be completed", () => {
    const state = deriveTaskDependencyState(
        { _id: "task-a", status: "in_progress" },
        [dependency({ _id: "task-b", status: "todo" })]
    );

    assert.equal(state.status, "in_progress");
    assert.equal(state.isBlocked, true);
    assert.throws(
        () => assertTaskCanBeCompleted(state),
        (error) => error.statusCode === 409 && error.errors.length === 1
    );
});


test("completed task cannot gain unfinished dependencies", () => {
    assert.throws(
        () => assertCompletedTaskCanUseDependencies(
            "completed",
            [dependency({ _id: "task-b", status: "todo" })]
        ),
        (error) => error.statusCode === 409
    );

    assert.doesNotThrow(() => assertCompletedTaskCanUseDependencies(
        "completed",
        [dependency({ _id: "task-b", status: "completed" })]
    ));
});


test("completed prerequisite cannot reopen while completed dependents exist", () => {
    assert.throws(
        () => assertTaskCanBeReopened([
            dependency({ _id: "dependent-task", status: "completed" }),
        ]),
        (error) => error.statusCode === 409
    );

    assert.doesNotThrow(() => assertTaskCanBeReopened([]));
});


test("milestone task remains compatible with dependency state and progress", () => {
    const milestoneId = new mongoose.Types.ObjectId();
    const dependencyId = new mongoose.Types.ObjectId();
    const combinedPayload = createTaskSchema.safeParse({
        title: "Milestone dependency task",
        milestone: milestoneId.toString(),
        dependsOn: [dependencyId.toString()],
    });
    const dependentTask = deriveTaskDependencyState(
        {
            _id: "task-a",
            milestone: milestoneId,
            status: "todo",
        },
        [dependency({ _id: "task-b", status: "in_progress" })]
    );

    const progress = calculateMilestoneProgress({
        status: "in_progress",
        dueDate: "2026-09-30T00:00:00.000Z",
        tasks: [dependentTask],
        now: new Date("2026-09-01T00:00:00.000Z"),
    });

    assert.equal(combinedPayload.success, true);
    assert.equal(dependentTask.milestone, milestoneId);
    assert.equal(dependentTask.isBlocked, true);
    assert.equal(progress.totalTasks, 1);
    assert.equal(progress.completedTasks, 0);
    assert.equal(progress.completionPercentage, 0);
});
