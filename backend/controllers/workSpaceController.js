import { Workspace } from "../models/workSpaceModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { WorkspaceInvitation } from "../models/workSpaceInvitationModel.js";


import { asyncHandler } from "../utils/asyncHandler.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import logActivity from "../utils/logActivity.js";
import ApiError from "../errors/ApiError.js";
import { User } from "../models/userModel.js";
import { buildWorkspaceMemberScope } from "../services/workloadService.js";
import {
    buildInvitationOnboardingContext,
    createOnboardingProcessForMembership,
} from "../services/onboardingService.js";
import { onboardingProcessWithProgress } from "../services/onboardingProgressService.js";
import {
    runWithOptionalTransaction,
    sessionOptions,
} from "../utils/optionalTransaction.js";

import {
    createWorkspaceSchema,
    inviteWorkspaceSchema,
    updateWorkspaceRoleSchema,
    updateMemberCapacitySchema,
    workspaceIdParamsSchema,
    workspaceMemberParamsSchema,
    invitationIdParamsSchema,
} from "../validations/workspaceValidation.js";



export const createWorkSpace = asyncHandler(async (req, res) => {

    const safeInput = createWorkspaceSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { name, description } = safeInput.data;
    const userId = req.user._id;

    const workspace = await runWithOptionalTransaction(async (session) => {
        const createdWorkspaces = await Workspace.create(
            [
                {
                    name,
                    description,
                    createdBy: userId,
                    owner: userId,
                },
            ],
            sessionOptions(session)
        );

        const createdWorkspace = createdWorkspaces[0];

        try {
            await WorkspaceMember.create(
                [
                    {
                        workspace: createdWorkspace._id,
                        user: userId,
                        role: "owner",
                    },
                ],
                sessionOptions(session)
            );
        }
        catch (error) {
            if (!session) {
                await Workspace.deleteOne({ _id: createdWorkspace._id });
            }

            throw error;
        }

        return createdWorkspace;
    });

    res.status(201).json({
        success: true,
        message: "Workspace created successfully.",
        workspace,
    });
});



export const inviteToWorkspace = asyncHandler( async (req, res) => {

    const safeInput = inviteWorkspaceSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const safeParams = workspaceIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { email, role } = safeInput.data;
    const workspaceId = req.workspaceMembership.workspace;

    const invitedUser = await User.findOne({ email });

    if (invitedUser) {
        const alreadyMember = await WorkspaceMember.findOne({
            workspace: workspaceId,
            user: invitedUser._id,
        });

        if (alreadyMember) {
            throw new ApiError( 409, "User is already a member of this workspace." );
        }
    }

    const isInvited = await WorkspaceInvitation.findOne({
        workspace: workspaceId,
        email,
        status: "pending",
    });

    if (isInvited) {
        throw new ApiError(
            409,
            "User already has a pending invitation."
        );
    }

    const invitation = await WorkspaceInvitation.create({
        workspace: workspaceId,
        email,
        role,
        invitedBy: req.user._id,
        expiresAt: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        ),
    });

    res.status(201).json({
        success: true,
        message: "Invitation created successfully.",
        invitation,
    });
});



export const getMyWorkSpaces = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const workspaces = await WorkspaceMember.find({
        user: userId,
    }).populate( "workspace", "name description owner isArchived" );


    res.status(200).json({
        success: true,
        workspaces,
    });
});


export const getMyWorkSpace = asyncHandler(async (req, res) => {

    const safeParams = workspaceIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId } = safeParams.data;

    const workspace = await Workspace.findById (workspaceId);

     if (!workspace) {
        throw new ApiError(404, "Workspace not found.");
    }

    res.status(200).json({
        success: true,
        workspace,
    });
});


export const removeFromWorkSpace = asyncHandler(async (req, res) => {
    const safeParams = workspaceMemberParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, memberId } = safeParams.data;

    const membership = await WorkspaceMember.findOne({
        _id: memberId,
        workspace: workspaceId,
    });

    if (!membership) {
        throw new ApiError( 404, "Member not found in this workspace." );
    }

    if (membership.role === "owner") {
        throw new ApiError( 403, "Workspace owner cannot be removed." );
    }

    if ( req.workspaceMembership.role === "admin" && membership.role === "admin" ) {
        throw new ApiError( 403, "Admin cannot remove another admin." );
    }

    await membership.deleteOne();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "MEMBER_REMOVED",
        metadata: {
            scope: "workspace",
            membershipId: membership._id,
            userId: membership.user,
            role: membership.role,
        },
    });

    res.status(200).json({
        success: true,
        message: "Member removed successfully from workspace.",
    });
});



export const updateRole = asyncHandler(async (req, res) => {
    const allowedRoles = ["admin", "member", "viewer"];
    const allowedRolesForAdmin = ["member", "viewer"];

    const safeParams = workspaceMemberParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, memberId } = safeParams.data;
    const safeInput = updateWorkspaceRoleSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { newRole } = safeInput.data;

    if (!allowedRoles.includes(newRole)) {
        throw new ApiError(400, "Invalid role.");
    }

    const membership = await WorkspaceMember.findOne({
        _id: memberId,
        workspace: workspaceId,  
    });

    if (!membership) {
        throw new ApiError( 404, "User is not a member of this workspace." );
    }

    if (membership.role === "owner") {
        throw new ApiError( 403, "Workspace owner role cannot be changed." );
    }

    if ( req.workspaceMembership.role === "admin" &&  membership.role === "admin" ) {
        throw new ApiError( 403, "Admin cannot change another admin's role." );
    }

    if ( req.workspaceMembership.role === "admin" && !allowedRolesForAdmin.includes(newRole) ) {
        throw new ApiError(  403, "Admin can only assign member or viewer roles." );
    }

    const previousRole = membership.role;

    membership.role = newRole;

    const updatedMember = await membership.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "ROLE_UPDATED",
        metadata: {
            scope: "workspace",
            membershipId: membership._id,
            userId: membership.user,
            previousRole,
            newRole,
        },
    });

    res.status(200).json({
        success: true,
        message: "Role updated successfully.",
        updatedMember,
    });
});


export const updateMemberCapacity = asyncHandler(async (req, res) => {
    const safeParams = workspaceMemberParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const safeInput = updateMemberCapacitySchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { workspaceId, memberId } = safeParams.data;
    const { weeklyCapacityHours } = safeInput.data;

    const membership = await WorkspaceMember.findOne(
        buildWorkspaceMemberScope(workspaceId, memberId)
    );

    if (!membership) {
        throw new ApiError(404, "Member not found in this workspace.");
    }

    const previousWeeklyCapacityHours = membership.weeklyCapacityHours ?? null;

    membership.weeklyCapacityHours = weeklyCapacityHours;
    await membership.save();

    await logActivity({
        workspace: workspaceId,
        actor: req.user._id,
        action: "MEMBER_CAPACITY_UPDATED",
        metadata: {
            membershipId: membership._id,
            userId: membership.user,
            previousWeeklyCapacityHours,
            newWeeklyCapacityHours: membership.weeklyCapacityHours,
        },
    });

    res.status(200).json({
        success: true,
        message: "Member capacity updated successfully.",
        member: membership,
    });
});


export const acceptInvitation = asyncHandler(async (req, res) => {
    const safeParams = invitationIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { invitationId } = safeParams.data;

    const invitation = await WorkspaceInvitation.findById(invitationId);

    if (!invitation) {
        throw new ApiError(404, "Invitation not found.");
    }

    if (invitation.status !== "pending") {
        throw new ApiError(400, "Invitation is no longer pending.");
    }

    if (invitation.email !== req.user.email) {
        throw new ApiError(
            403,
            "This invitation does not belong to you."
        );
    }

    if (invitation.expiresAt < new Date()) {
        throw new ApiError(400, "Invitation has expired.");
    }

    const alreadyMember = await WorkspaceMember.findOne({
        workspace: invitation.workspace,
        user: req.user._id,
    });

    if (alreadyMember) {
        throw new ApiError(
            409,
            "You are already a member of this workspace."
        );
    }

    const invitationResult = await runWithOptionalTransaction(async (session) => {
        const createdMemberships = await WorkspaceMember.create(
            [
                {
                    workspace: invitation.workspace,
                    user: req.user._id,
                    role: invitation.role,
                },
            ],
            sessionOptions(session)
        );

        const createdMembership = createdMemberships[0];

        try {
            invitation.status = "accepted";

            await invitation.save(sessionOptions(session));

            const supervisorQuery = WorkspaceMember.findOne({
                workspace: invitation.workspace,
                user: invitation.invitedBy,
            });
            const supervisorMembership = session
                ? await supervisorQuery.session(session)
                : await supervisorQuery;

            const createdOnboardingProcess = await
                createOnboardingProcessForMembership(
                buildInvitationOnboardingContext({
                    invitation,
                    membership: createdMembership,
                    acceptedBy: req.user._id,
                    supervisorIsActive: Boolean(supervisorMembership),
                    session,
                })
            );

            return {
                membership: createdMembership,
                onboardingProcess: createdOnboardingProcess,
            };
        }
        catch (error) {
            if (!session) {
                invitation.status = "pending";
                await Promise.allSettled([
                    WorkspaceMember.deleteOne({
                        _id: createdMembership._id,
                    }),
                    invitation.save(),
                ]);
            }

            throw error;
        }
    });
    const { membership, onboardingProcess } = invitationResult;

    await logActivity({
        workspace: invitation.workspace,
        actor: req.user._id,
        action: "MEMBER_ADDED",
        metadata: {
            scope: "workspace",
            membershipId: membership._id,
            userId: membership.user,
            role: membership.role,
        },
    });

    if (onboardingProcess) {
        await logActivity({
            workspace: invitation.workspace,
            actor: req.user._id,
            action: "ONBOARDING_PROCESS_STARTED",
            metadata: {
                processId: onboardingProcess._id,
                membershipId: membership._id,
                memberId: membership.user,
                supervisorId: onboardingProcess.supervisor,
                templateId: onboardingProcess.template,
                templateVersion: onboardingProcess.templateVersion,
                source: "invitation_acceptance",
            },
        });
    }

    res.status(200).json({
        success: true,
        message: "Invitation accepted successfully.",
        membership,
        onboardingProcess: onboardingProcess
            ? onboardingProcessWithProgress(onboardingProcess, new Date())
            : null,
    });
});



export const rejectInvitation = asyncHandler(async (req, res) => {
    const safeParams = invitationIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { invitationId } = safeParams.data;

    const invitation = await WorkspaceInvitation.findById(invitationId);

    if (!invitation) {
        throw new ApiError(404, "Invitation not found.");
    }

    if (invitation.email !== req.user.email) {
        throw new ApiError(
            403,
            "This invitation does not belong to you."
        );
    }

    if (invitation.status !== "pending") {
        throw new ApiError(
            400,
            "Invitation is no longer pending."
        );
    }

    invitation.status = "rejected";

    await invitation.save();

    res.status(200).json({
        success: true,
        message: "Invitation rejected successfully.",
    });
});


export const getMyInvitations = asyncHandler(async (req, res ) => {
    const email = req.user.email;

    const invitations = await WorkspaceInvitation.find({
        email,
        status: "pending",
    }).populate("workspace", "name owner");

    res.status(200).json({
        success: true,
        invitations,
    });
});


export const getWorkspaceMembers = asyncHandler(async (req, res) => {
    const safeParams = workspaceIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId } = safeParams.data;

    const workspaceMembers = await WorkspaceMember.find({
        workspace: workspaceId,
    }).populate("user", "name email");

    res.status(200).json({
        success: true,
        workspaceMembers,
    });
});
