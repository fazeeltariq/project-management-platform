import ApiError from "../errors/ApiError.js";


const allowedTransitions = {
    planned: ["in_progress", "completed"],
    in_progress: ["planned", "completed"],
    completed: ["in_progress"],
};


export const validateMilestoneStatusTransition = ({
    currentStatus,
    nextStatus,
    tasks = [],
}) => {
    if (currentStatus === nextStatus) {
        return {
            changed: false,
            reopening: false,
        };
    }

    if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
        throw new ApiError(
            409,
            `Milestone cannot move from ${currentStatus} to ${nextStatus}.`
        );
    }

    if (nextStatus === "completed") {
        const unfinishedTasks = tasks.filter((task) => task.status !== "completed");

        if (unfinishedTasks.length > 0) {
            throw new ApiError(
                409,
                "Milestone cannot be completed while linked active tasks are unfinished.",
                unfinishedTasks.map((task) => ({
                    field: "tasks",
                    message: `Task ${task._id} is ${task.status}.`,
                }))
            );
        }
    }

    return {
        changed: true,
        reopening: currentStatus === "completed" && nextStatus === "in_progress",
    };
};
