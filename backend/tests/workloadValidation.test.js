import test from "node:test";
import assert from "node:assert/strict";

import mongoose from "mongoose";

import { ActivityLog } from "../models/activityLogModel.js";
import { Task } from "../models/taskModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import {
    createTaskSchema,
    updateTaskSchema,
} from "../validations/taskValidation.js";
import { updateMemberCapacitySchema } from "../validations/workspaceValidation.js";


test("legacy workspace members and tasks default capacity and effort to null", () => {
    const workspaceMember = new WorkspaceMember({
        workspace: new mongoose.Types.ObjectId(),
        user: new mongoose.Types.ObjectId(),
    });
    const task = new Task({
        project: new mongoose.Types.ObjectId(),
        title: "Legacy task",
        createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(workspaceMember.weeklyCapacityHours, null);
    assert.equal(task.estimatedHours, null);
    assert.deepEqual(task.dependsOn, []);
    assert.equal(task.milestone, null);
});


test("capacity accepts decimals, zero, and null", () => {
    for (const weeklyCapacityHours of [37.5, 0, null]) {
        assert.equal(
            updateMemberCapacitySchema.safeParse({ weeklyCapacityHours }).success,
            true
        );
    }
});


test("capacity rejects negative, over-168, and string values", () => {
    for (const weeklyCapacityHours of [-1, 169, "40"]) {
        assert.equal(
            updateMemberCapacitySchema.safeParse({ weeklyCapacityHours }).success,
            false
        );
    }
});


test("task creation and update accept decimal, zero, and null effort", () => {
    assert.equal(createTaskSchema.safeParse({
        title: "Estimated task",
        estimatedHours: 7.5,
    }).success, true);
    assert.equal(updateTaskSchema.safeParse({ estimatedHours: 0 }).success, true);
    assert.equal(updateTaskSchema.safeParse({ estimatedHours: null }).success, true);
});


test("negative and string task effort values are rejected", () => {
    assert.equal(
        createTaskSchema.safeParse({ title: "Task", estimatedHours: -1 }).success,
        false
    );
    assert.equal(
        updateTaskSchema.safeParse({ estimatedHours: "8" }).success,
        false
    );
});


test("milestones and dependencies remain compatible with task estimates", () => {
    const milestone = new mongoose.Types.ObjectId().toString();
    const dependency = new mongoose.Types.ObjectId().toString();
    const result = createTaskSchema.safeParse({
        title: "Integrated task",
        milestone,
        dependsOn: [dependency],
        estimatedHours: 12,
    });

    assert.equal(result.success, true);
});


test("capacity activity action is registered", () => {
    assert.equal(
        ActivityLog.schema.path("action").enumValues.includes(
            "MEMBER_CAPACITY_UPDATED"
        ),
        true
    );
});
