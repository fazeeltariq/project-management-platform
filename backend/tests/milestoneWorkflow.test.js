import test from "node:test";
import assert from "node:assert/strict";

import { validateMilestoneStatusTransition } from "../services/milestoneWorkflow.js";


test("completion fails when a linked active task is unfinished", () => {
    assert.throws(
        () => validateMilestoneStatusTransition({
            currentStatus: "in_progress",
            nextStatus: "completed",
            tasks: [
                { _id: "task-1", status: "completed" },
                { _id: "task-2", status: "in_progress" },
            ],
        }),
        (error) => {
            assert.equal(error.statusCode, 409);
            assert.equal(error.errors.length, 1);
            assert.match(error.errors[0].message, /task-2/);
            return true;
        }
    );
});


test("completion succeeds when every linked active task is completed", () => {
    const transition = validateMilestoneStatusTransition({
        currentStatus: "in_progress",
        nextStatus: "completed",
        tasks: [
            { _id: "task-1", status: "completed" },
            { _id: "task-2", status: "completed" },
        ],
    });

    assert.deepEqual(transition, {
        changed: true,
        reopening: false,
    });
});


test("milestone without linked tasks can be completed manually", () => {
    assert.doesNotThrow(() => validateMilestoneStatusTransition({
        currentStatus: "planned",
        nextStatus: "completed",
        tasks: [],
    }));
});


test("completed milestone can reopen only to in_progress", () => {
    const transition = validateMilestoneStatusTransition({
        currentStatus: "completed",
        nextStatus: "in_progress",
        tasks: [],
    });

    assert.equal(transition.reopening, true);

    assert.throws(
        () => validateMilestoneStatusTransition({
            currentStatus: "completed",
            nextStatus: "planned",
            tasks: [],
        }),
        (error) => error.statusCode === 409
    );
});
