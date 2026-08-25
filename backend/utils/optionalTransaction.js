import mongoose from "mongoose";


export const connectionSupportsTransactions = (
    connection = mongoose.connection
) => {
    const topologyType = connection?.client?.topology?.description?.type;

    // MongoDB's Node driver reports a standalone deployment as "Single".
    // Leave unknown/mock topologies transaction-capable so tests and startup
    // races do not silently weaken atomicity.
    return topologyType !== "Single";
};


export const runWithOptionalTransaction = async (operation) => {
    if (!connectionSupportsTransactions()) {
        return operation(null);
    }

    const session = await mongoose.startSession();
    let result;

    try {
        await session.withTransaction(async () => {
            result = await operation(session);
        });

        return result;
    }
    finally {
        await session.endSession();
    }
};


export const sessionOptions = (session) => session ? { session } : {};
