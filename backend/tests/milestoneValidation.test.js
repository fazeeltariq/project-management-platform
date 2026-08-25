import test from "node:test";
import assert from "node:assert/strict";

import mongoose from "mongoose";

import {
    createMilestoneSchema,
    updateMilestoneSchema,
    updateMilestoneStatusSchema,
} from "../validations/milestoneValidation.js";
import {
    createTaskSchema,
    updateTaskSchema,
} from "../validations/taskValidation.js";


test("milestone creation requires title and deadline", () => {
    const valid = createMilestoneSchema.safeParse({
        title: "Release candidate",
        dueDate: "2026-09-01T00:00:00.000Z",
    });
    const missingDeadline = createMilestoneSchema.safeParse({
        title: "Release candidate",
    });

    assert.equal(valid.success, true);
    assert.equal(valid.data.dueDate instanceof Date, true);
    assert.equal(missingDeadline.success, false);
});


test("general milestone update cannot bypass the status workflow", () => {
    const result = updateMilestoneSchema.safeParse({
        status: "completed",
    });

    assert.equal(result.success, false);
});


test("milestone status accepts only planned, in_progress, or completed", () => {
    for (const status of ["planned", "in_progress", "completed"]) {
        assert.equal(
            updateMilestoneStatusSchema.safeParse({ status }).success,
            true
        );
    }

    assert.equal(
        updateMilestoneStatusSchema.safeParse({ status: "overdue" }).success,
        false
    );
});


test("legacy task payload remains valid without a milestone", () => {
    const result = createTaskSchema.safeParse({
        title: "Existing task workflow",
    });

    assert.equal(result.success, true);
    assert.equal(result.data.milestone, undefined);
});


test("task payload accepts a valid milestone id or null", () => {
    const milestoneId = new mongoose.Types.ObjectId().toString();

    assert.equal(
        createTaskSchema.safeParse({
            title: "Linked task",
            milestone: milestoneId,
        }).success,
        true
    );
    assert.equal(
        updateTaskSchema.safeParse({ milestone: null }).success,
        true
    );
    assert.equal(
        updateTaskSchema.safeParse({ milestone: "not-an-object-id" }).success,
        false
    );
});
