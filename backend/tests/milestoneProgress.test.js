import test from "node:test";
import assert from "node:assert/strict";

import { calculateMilestoneProgress } from "../services/milestoneProgress.js";


const now = new Date("2026-08-22T12:00:00.000Z");


test("milestone without tasks has null progress and is not ready", () => {
    const progress = calculateMilestoneProgress({
        status: "planned",
        dueDate: "2026-08-30T12:00:00.000Z",
        tasks: [],
        now,
    });

    assert.deepEqual(progress, {
        totalTasks: 0,
        completedTasks: 0,
        completionPercentage: null,
        isOverdue: false,
        readyForCompletion: false,
    });
});


test("milestone progress is calculated from active tasks supplied by the caller", () => {
    const progress = calculateMilestoneProgress({
        status: "in_progress",
        dueDate: "2026-08-30T12:00:00.000Z",
        tasks: [
            { status: "completed" },
            { status: "completed" },
            { status: "in_progress" },
        ],
        now,
    });

    assert.equal(progress.totalTasks, 3);
    assert.equal(progress.completedTasks, 2);
    assert.equal(progress.completionPercentage, 66.67);
    assert.equal(progress.readyForCompletion, false);
});


test("open milestone is ready when every linked task is completed", () => {
    const progress = calculateMilestoneProgress({
        status: "in_progress",
        dueDate: "2026-08-30T12:00:00.000Z",
        tasks: [
            { status: "completed" },
            { status: "completed" },
        ],
        now,
    });

    assert.equal(progress.completionPercentage, 100);
    assert.equal(progress.readyForCompletion, true);
});


test("overdue is derived from deadline and status", () => {
    const openProgress = calculateMilestoneProgress({
        status: "in_progress",
        dueDate: "2026-08-21T12:00:00.000Z",
        tasks: [],
        now,
    });
    const completedProgress = calculateMilestoneProgress({
        status: "completed",
        dueDate: "2026-08-21T12:00:00.000Z",
        tasks: [],
        now,
    });

    assert.equal(openProgress.isOverdue, true);
    assert.equal(completedProgress.isOverdue, false);
});


test("completed milestone is never reported as ready for completion", () => {
    const progress = calculateMilestoneProgress({
        status: "completed",
        dueDate: "2026-08-30T12:00:00.000Z",
        tasks: [{ status: "completed" }],
        now,
    });

    assert.equal(progress.readyForCompletion, false);
});
