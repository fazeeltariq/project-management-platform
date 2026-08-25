import { Task } from "../models/taskModel.js";
import ApiError from "../errors/ApiError.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString().toLowerCase();
};


const asPlainObject = (value) => typeof value?.toObject === "function"
    ? value.toObject()
    : value;


const dependencyErrorDetails = (dependencies, messagePrefix) =>
    dependencies.map((dependency) => ({
        field: "dependsOn",
        message: `${messagePrefix} ${dependency._id}: ${dependency.title}.`,
    }));


export const buildActiveProjectScope = (workspaceId, projectId) => ({
    _id: projectId,
    workspace: workspaceId,
    isArchived: false,
});


export const validateDependencyReferences = ({
    projectId,
    taskId = null,
    dependencyIds,
    dependencyTasks,
}) => {
    const normalizedIds = dependencyIds.map(
        (dependencyId) => dependencyId.toString().toLowerCase()
    );
    const uniqueIds = new Set(normalizedIds);

    if (uniqueIds.size !== normalizedIds.length) {
        throw new ApiError(400, "Dependency task IDs must be unique.");
    }

    if (taskId && normalizedIds.includes(taskId.toString().toLowerCase())) {
        throw new ApiError(400, "A task cannot depend on itself.");
    }

    const tasksById = new Map(
        dependencyTasks.map((dependencyTask) => [
            dependencyTask._id.toString().toLowerCase(),
            dependencyTask,
        ])
    );

    const invalidIds = normalizedIds.filter((dependencyId) => {
        const dependencyTask = tasksById.get(dependencyId);

        return !dependencyTask ||
            dependencyTask.isArchived ||
            dependencyTask.project.toString().toLowerCase() !==
                projectId.toString().toLowerCase();
    });

    if (invalidIds.length > 0) {
        throw new ApiError(
            400,
            "Every dependency must be an active task in the same project.",
            invalidIds.map((dependencyId) => ({
                field: "dependsOn",
                message: `Task ${dependencyId} is not an active task in this project.`,
            }))
        );
    }

    return normalizedIds.map((dependencyId) => tasksById.get(dependencyId));
};


export const buildDependencyAdjacency = (tasks) => {
    const adjacency = new Map();

    for (const task of tasks) {
        if (task.isArchived) {
            continue;
        }

        adjacency.set(
            task._id.toString().toLowerCase(),
            (task.dependsOn || []).map(idOf).filter(Boolean)
        );
    }

    return adjacency;
};


export const findDependencyCycle = ({
    taskId,
    proposedDependencyIds,
    adjacency,
}) => {
    const startTaskId = taskId.toString().toLowerCase();
    const proposedIds = proposedDependencyIds.map(
        (dependencyId) => dependencyId.toString().toLowerCase()
    );
    const proposedAdjacency = new Map(adjacency);

    proposedAdjacency.set(startTaskId, proposedIds);

    for (const dependencyId of proposedIds) {
        const stack = [
            {
                currentId: dependencyId,
                path: [startTaskId, dependencyId],
            },
        ];
        const visited = new Set();

        while (stack.length > 0) {
            const { currentId, path } = stack.pop();

            if (currentId === startTaskId) {
                return path;
            }

            if (visited.has(currentId)) {
                continue;
            }

            visited.add(currentId);

            for (const nextId of proposedAdjacency.get(currentId) || []) {
                stack.push({
                    currentId: nextId,
                    path: [...path, nextId],
                });
            }
        }
    }

    return null;
};


export const validateTaskDependencies = async ({
    projectId,
    taskId = null,
    dependencyIds,
}) => {
    if (dependencyIds.length === 0) {
        return [];
    }

    const dependencyTasks = await Task.find({
        _id: { $in: dependencyIds },
    }).select("project title status isArchived dependsOn");

    const validatedDependencies = validateDependencyReferences({
        projectId,
        taskId,
        dependencyIds,
        dependencyTasks,
    });

    if (!taskId) {
        return validatedDependencies;
    }

    const projectTasks = await Task.find({
        project: projectId,
        isArchived: false,
    }).select("dependsOn isArchived");

    const cycle = findDependencyCycle({
        taskId,
        proposedDependencyIds: dependencyIds,
        adjacency: buildDependencyAdjacency(projectTasks),
    });

    if (cycle) {
        throw new ApiError(
            409,
            "Task dependencies would create a circular dependency.",
            [
                {
                    field: "dependsOn",
                    message: `Cycle: ${cycle.join(" -> ")}`,
                },
            ]
        );
    }

    return validatedDependencies;
};


export const deriveTaskDependencyState = (task, dependencies = []) => {
    const taskObject = asPlainObject(task);
    const activeDependencies = dependencies
        .filter((dependency) => !dependency.isArchived)
        .map(asPlainObject);
    const blockedBy = activeDependencies.filter(
        (dependency) => dependency.status !== "completed"
    );

    return {
        ...taskObject,
        dependsOn: activeDependencies,
        isBlocked: blockedBy.length > 0,
        blockedBy,
    };
};


export const decorateTasksWithDependencyState = async (tasks, projectId) => {
    const dependencyIds = [
        ...new Set(
            tasks.flatMap((task) =>
                (task.dependsOn || []).map(idOf).filter(Boolean)
            )
        ),
    ];

    const dependencies = dependencyIds.length === 0
        ? []
        : await Task.find({
            _id: { $in: dependencyIds },
            project: projectId,
            isArchived: false,
        })
            .select("title status priority dueDate milestone isArchived")
            .lean();

    const dependenciesById = new Map(
        dependencies.map((dependency) => [
            dependency._id.toString().toLowerCase(),
            dependency,
        ])
    );

    return tasks.map((task) => {
        const taskDependencies = (task.dependsOn || [])
            .map((dependencyId) => dependenciesById.get(idOf(dependencyId)))
            .filter(Boolean);

        return deriveTaskDependencyState(task, taskDependencies);
    });
};


export const assertTaskCanBeCompleted = (dependencyState) => {
    if (!dependencyState.isBlocked) {
        return;
    }

    throw new ApiError(
        409,
        "Task cannot be completed while its dependencies are unfinished.",
        dependencyErrorDetails(dependencyState.blockedBy, "Blocked by task")
    );
};


export const assertCompletedTaskCanUseDependencies = (taskStatus, dependencies) => {
    if (taskStatus !== "completed") {
        return;
    }

    const unfinishedDependencies = dependencies.filter(
        (dependency) => dependency.status !== "completed"
    );

    if (unfinishedDependencies.length > 0) {
        throw new ApiError(
            409,
            "A completed task cannot gain unfinished dependencies.",
            dependencyErrorDetails(unfinishedDependencies, "Unfinished dependency")
        );
    }
};


export const assertTaskCanBeReopened = (completedDependents) => {
    if (completedDependents.length === 0) {
        return;
    }

    throw new ApiError(
        409,
        "Reopen completed dependent tasks before reopening this prerequisite task.",
        dependencyErrorDetails(completedDependents, "Completed dependent task")
    );
};


export const getCompletedDependents = (projectId, taskId) => Task.find({
    project: projectId,
    dependsOn: taskId,
    status: "completed",
    isArchived: false,
}).select("title status dueDate");
