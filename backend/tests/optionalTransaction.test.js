import test from "node:test";
import assert from "node:assert/strict";

import {
    connectionSupportsTransactions,
    sessionOptions,
} from "../utils/optionalTransaction.js";


const connectionWithTopology = (type) => ({
    client: {
        topology: {
            description: { type },
        },
    },
});


test("standalone MongoDB topology skips transactions", () => {
    assert.equal(
        connectionSupportsTransactions(connectionWithTopology("Single")),
        false
    );
});


test("replica sets and sharded deployments retain transactions", () => {
    assert.equal(
        connectionSupportsTransactions(
            connectionWithTopology("ReplicaSetWithPrimary")
        ),
        true
    );
    assert.equal(
        connectionSupportsTransactions(connectionWithTopology("Sharded")),
        true
    );
});


test("session options are omitted for standalone operations", () => {
    const session = { id: "session-1" };

    assert.deepEqual(sessionOptions(null), {});
    assert.deepEqual(sessionOptions(session), { session });
});
