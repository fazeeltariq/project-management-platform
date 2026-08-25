import { OnboardingProcess } from "../models/onboardingProcessModel.js";
import { OnboardingTemplate } from "../models/onboardingTemplateModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import ApiError from "../errors/ApiError.js";
import {
    buildOnboardingProcessSnapshot,
    onboardingProcessWithProgress,
} from "./onboardingProgressService.js";


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const runWithSession = (query, session) => session
    ? query.session(session)
    : query;


export const buildActiveOnboardingTemplateScope = (workspaceId, templateId) => ({
    _id: templateId,
    workspace: workspaceId,
    isArchived: false,
});


export const buildWorkspaceActiveTemplateScope = (workspaceId) => ({
    workspace: workspaceId,
    isArchived: false,
});


export const buildActiveOnboardingProcessScope = (workspaceId, processId) => ({
    _id: processId,
    workspace: workspaceId,
    isArchived: false,
});


export const buildWorkspaceMembershipScope = (workspaceId, membershipId) => ({
    _id: membershipId,
    workspace: workspaceId,
});


export const buildWorkspaceSupervisorScope = (workspaceId, supervisorId) => ({
    workspace: workspaceId,
    user: supervisorId,
});


export const nextOnboardingTemplateVersion = (currentVersion) =>
    Number(currentVersion) + 1;


export const buildInvitationOnboardingContext = ({
    invitation,
    membership,
    acceptedBy,
    supervisorIsActive,
    session = null,
}) => ({
    workspaceId: invitation.workspace,
    membership,
    memberId: membership.user,
    supervisorId: supervisorIsActive ? invitation.invitedBy : null,
    startedAt: membership.joinedAt,
    createdBy: acceptedBy,
    session,
});


export const createOnboardingProcessForMembership = async ({
    workspaceId,
    membership,
    memberId,
    supervisorId = null,
    startedAt,
    createdBy,
    session = null,
}) => {
    const template = await runWithSession(
        OnboardingTemplate.findOne(
            buildWorkspaceActiveTemplateScope(workspaceId)
        ),
        session
    );

    if (!template) {
        return null;
    }

    const duplicateProcess = await runWithSession(
        OnboardingProcess.findOne({ membership: membership._id }),
        session
    );

    if (duplicateProcess) {
        throw new ApiError(
            409,
            "This workspace membership already has an onboarding process."
        );
    }

    const snapshot = buildOnboardingProcessSnapshot({
        template,
        membership,
        memberId,
        supervisorId,
        startedAt,
        createdBy,
    });
    const createdProcesses = session
        ? await OnboardingProcess.create([snapshot], { session })
        : await OnboardingProcess.create([snapshot]);

    return createdProcesses[0];
};


export const findWorkspaceMembership = async (workspaceId, membershipId) => {
    const membership = await WorkspaceMember.findOne(
        buildWorkspaceMembershipScope(workspaceId, membershipId)
    );

    if (!membership) {
        throw new ApiError(404, "Member not found in this workspace.");
    }

    return membership;
};


export const validateOnboardingSupervisor = async (
    workspaceId,
    supervisorId
) => {
    if (supervisorId === null || supervisorId === undefined) {
        return null;
    }

    const membership = await WorkspaceMember.findOne(
        buildWorkspaceSupervisorScope(workspaceId, supervisorId)
    );

    if (!membership) {
        throw new ApiError(
            400,
            "Supervisor must be an active member of this workspace."
        );
    }

    return membership;
};


const populateProcessQuery = (query) => query
    .populate("member", "name email")
    .populate("supervisor", "name email")
    .populate("createdBy", "name email")
    .populate("steps.completedBy", "name email");


export const listWorkspaceOnboardingProcesses = async ({
    workspaceId,
    filters = {},
    evaluatedAt = new Date(),
}) => {
    const query = {
        workspace: workspaceId,
        isArchived: false,
    };

    if (filters.memberId) {
        query.member = filters.memberId;
    }

    if (filters.supervisorId) {
        query.supervisor = filters.supervisorId;
    }

    const processes = await populateProcessQuery(
        OnboardingProcess.find(query)
    )
        .sort({ startedAt: -1 })
        .lean();
    const decoratedProcesses = processes.map((process) =>
        onboardingProcessWithProgress(process, evaluatedAt)
    );

    return filters.status
        ? decoratedProcesses.filter((process) => process.status === filters.status)
        : decoratedProcesses;
};


export const getWorkspaceOnboardingProcessById = async ({
    workspaceId,
    processId,
    evaluatedAt = new Date(),
}) => {
    const process = await populateProcessQuery(OnboardingProcess.findOne(
        buildActiveOnboardingProcessScope(workspaceId, processId)
    )).lean();

    if (!process) {
        throw new ApiError(404, "Onboarding process not found in this workspace.");
    }

    return onboardingProcessWithProgress(process, evaluatedAt);
};


export const getMyWorkspaceOnboardingProcess = async ({
    workspaceId,
    memberId,
    evaluatedAt = new Date(),
}) => {
    const process = await populateProcessQuery(OnboardingProcess.findOne({
        workspace: workspaceId,
        member: memberId,
        isArchived: false,
    })).lean();

    if (!process) {
        throw new ApiError(404, "You do not have an onboarding process in this workspace.");
    }

    return onboardingProcessWithProgress(process, evaluatedAt);
};


export const idsMatch = (left, right) => idOf(left) === idOf(right);
