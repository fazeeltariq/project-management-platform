import test from "node:test";
import assert from "node:assert/strict";

import { ActivityLog } from "../models/activityLogModel.js";


test("resource and allocation activity actions are registered", () => {
    const actionValues = ActivityLog.schema.path("action").enumValues;

    for (const action of [
        "RESOURCE_CREATED",
        "RESOURCE_UPDATED",
        "RESOURCE_ARCHIVED",
        "RESOURCE_ALLOCATION_CREATED",
        "RESOURCE_ALLOCATION_UPDATED",
        "RESOURCE_ALLOCATION_ARCHIVED",
    ]) {
        assert.equal(actionValues.includes(action), true);
    }
});
