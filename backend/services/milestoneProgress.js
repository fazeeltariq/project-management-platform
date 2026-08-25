export const calculateMilestoneProgress = ({
    status,
    dueDate,
    tasks = [],
    now = new Date(),
}) => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(
        (task) => task.status === "completed"
    ).length;

    const completionPercentage = totalTasks === 0
        ? null
        : Number(((completedTasks / totalTasks) * 100).toFixed(2));

    return {
        totalTasks,
        completedTasks,
        completionPercentage,
        isOverdue:
            status !== "completed" && new Date(dueDate).getTime() < now.getTime(),
        readyForCompletion:
            status !== "completed" &&
            totalTasks > 0 &&
            completedTasks === totalTasks,
    };
};


export const milestoneWithProgress = (milestone, tasks = [], now = new Date()) => {
    const milestoneObject = typeof milestone.toObject === "function"
        ? milestone.toObject()
        : milestone;

    return {
        ...milestoneObject,
        ...calculateMilestoneProgress({
            status: milestoneObject.status,
            dueDate: milestoneObject.dueDate,
            tasks,
            now,
        }),
    };
};
