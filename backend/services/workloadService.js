import { Project } from "../models/projectModel.js";
import { ProjectMember } from "../models/projectMemberModel.js";
import { Task } from "../models/taskModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import ApiError from "../errors/ApiError.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const asPlainObject = (value) => typeof value?.toObject === "function"
    ? value.toObject()
    : value;


const roundToTwoDecimals = (value) => Number(value.toFixed(2));


export const buildWorkloadProjectScope = (workspaceId, projectId) => ({
    _id: projectId,
    workspace: workspaceId,
    isArchived: false,
});


export const buildWorkspaceMemberScope = (workspaceId, memberId) => ({
    _id: memberId,
    workspace: workspaceId,
});


export const calculateMemberWorkload = ({ membership, tasks }) => {
    const membershipObject = asPlainObject(membership);
    const userId = idOf(membershipObject.user);
    const assignedTasks = tasks.filter(
        (task) => idOf(task.assignedTo) === userId
    );
    const estimatedTasks = assignedTasks.filter(
        (task) => task.estimatedHours !== null && task.estimatedHours !== undefined
    );
    const activeTaskCount = assignedTasks.length;
    const estimatedTaskCount = estimatedTasks.length;
    const unestimatedTaskCount = activeTaskCount - estimatedTaskCount;
    const assignedEstimatedHours = roundToTwoDecimals(
        estimatedTasks.reduce(
            (total, task) => total + Number(task.estimatedHours),
            0
        )
    );
    const weeklyCapacityHours = membershipObject.weeklyCapacityHours ?? null;

    let capacityStatus;
    let utilizationPercentage = null;

    if (weeklyCapacityHours === null) {
        capacityStatus = "missing";
    } else if (weeklyCapacityHours === 0) {
        capacityStatus = "unavailable";
    } else {
        capacityStatus = "configured";
        utilizationPercentage = roundToTwoDecimals(
            (assignedEstimatedHours / weeklyCapacityHours) * 100
        );
    }

    return {
        workspaceMemberId: membershipObject._id,
        user: membershipObject.user,
        role: membershipObject.role,
        weeklyCapacityHours,
        activeTaskCount,
        estimatedTaskCount,
        unestimatedTaskCount,
        assignedEstimatedHours,
        hasUnestimatedWork: unestimatedTaskCount > 0,
        capacityStatus,
        utilizationPercentage,
        hasAssignedWorkWithoutCapacity:
            weeklyCapacityHours === 0 && activeTaskCount > 0,
    };
};


export const calculateWorkloadRows = ({
    memberships,
    tasks,
    activeProjectIds,
}) => {
    const activeProjectIdSet = new Set(activeProjectIds.map(idOf));
    const activeTasks = tasks.filter((task) =>
        task.assignedTo !== null &&
        task.assignedTo !== undefined &&
        !task.isArchived &&
        task.status !== "completed" &&
        activeProjectIdSet.has(idOf(task.project))
    );

    return memberships.map((membership) => calculateMemberWorkload({
        membership,
        tasks: activeTasks,
    }));
};


const getWorkspaceMemberships = (workspaceId) => WorkspaceMember.find({
    workspace: workspaceId,
})
    .populate("user", "name email")
    .sort({ joinedAt: 1 })
    .lean();


const getProjectMemberships = async (workspaceId, projectId) => {
    const projectMembers = await ProjectMember.find({
        project: projectId,
    }).select("user").lean();
    const projectUserIds = projectMembers.map((membership) => membership.user);

    if (projectUserIds.length === 0) {
        return [];
    }

    return WorkspaceMember.find({
        workspace: workspaceId,
        user: { $in: projectUserIds },
    })
        .populate("user", "name email")
        .sort({ joinedAt: 1 })
        .lean();
};


const getActiveWorkloadTasks = (projectIds) => {
    if (projectIds.length === 0) {
        return [];
    }

    return Task.find({
        project: { $in: projectIds },
        assignedTo: { $ne: null },
        isArchived: false,
        status: { $ne: "completed" },
    })
        .select("project assignedTo estimatedHours status isArchived milestone dependsOn")
        .lean();
};


export const getWorkspaceWorkload = async (workspaceId) => {
    const [memberships, projects] = await Promise.all([
        getWorkspaceMemberships(workspaceId),
        Project.find({
            workspace: workspaceId,
            isArchived: false,
        }).select("_id").lean(),
    ]);
    const projectIds = projects.map((project) => project._id);
    const tasks = await getActiveWorkloadTasks(projectIds);

    return calculateWorkloadRows({
        memberships,
        tasks,
        activeProjectIds: projectIds,
    });
};


export const getProjectWorkload = async (workspaceId, projectId) => {
    const project = await Project.findOne(
        buildWorkloadProjectScope(workspaceId, projectId)
    ).select("_id").lean();

    if (!project) {
        throw new ApiError(404, "Project not found in this workspace.");
    }

    const [memberships, tasks] = await Promise.all([
        getProjectMemberships(workspaceId, projectId),
        getActiveWorkloadTasks([project._id]),
    ]);

    return calculateWorkloadRows({
        memberships,
        tasks,
        activeProjectIds: [project._id],
    });
};
