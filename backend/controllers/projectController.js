import mongoose from "mongoose";

import { Workspace } from "../models/workSpaceModel.js";
import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import { WorkspaceInvitation } from "../models/workSpaceInvitationModel.js";
import { Project } from "../models/projectModel.js";
import { ProjectMember } from "../models/projectMemberModel.js"


import { asyncHandler } from "../utils/asyncHandler.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import logActivity from "../utils/logActivity.js";
import ApiError from "../errors/ApiError.js";


import {
    createProjectSchema,
    updateProjectSchema,
    workspaceIdParamsSchema,
    workspaceProjectParamsSchema,
    workspaceProjectMemberParamsSchema,
} from "../validations/projectValidation.js";


export const createProject = asyncHandler(async (req, res) => {
    const safeParams = workspaceIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId } = safeParams.data;

    const safeInput = createProjectSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { name, description, status, startDate, dueDate, } = safeInput.data;

    const project = await Project.create({
        name,
        description,
        workspace: workspaceId,
        createdBy: req.user._id,
        status,
        startDate,
        dueDate,
    });

    await logActivity({
        workspace: workspaceId,
        project: project._id,
        actor: req.user._id,
        action: "PROJECT_CREATED",
        metadata: {
            projectName: project.name,
        },
    });

    res.status(201).json({
        success: true,
        message: "Project created successfully.",
        project,
    });
});



export const getProjects = asyncHandler(async (req, res) => {
    const safeParams = workspaceIdParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId } = safeParams.data;

    const projects = await Project.find({
        workspace: workspaceId,
        isArchived: false,
    })
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        projects,
    });
});


export const getProjectById = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId } = safeParams.data;

    const project = await Project.findOne({ _id: projectId, workspace: workspaceId, })
    .populate("createdBy", "name email");

    if (!project) {
        throw new ApiError( 404, "Project not found in this workspace." );
    }

    res.status(200).json({
        success: true,
        project,
    });
});


export const updateProject = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId } = safeParams.data;

    const safeInput = updateProjectSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const project = await Project.findOne({
        _id: projectId,
        workspace: workspaceId,
    });

    if (!project) {
        throw new ApiError( 404, "Project not found in this workspace." );
    }

    Object.assign(project, safeInput.data);

    const updatedProject = await project.save();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "PROJECT_UPDATED",
        metadata: {
            updatedFields: Object.keys(safeInput.data),
        },
    });

    res.status(200).json({
        success: true,
        message: "Project updated successfully.",
        project: updatedProject,
    });
});


export const deleteProject = asyncHandler(async (req, res) => {
    const safeParams = workspaceProjectParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId } = safeParams.data;

    const project = await Project.findOne({
        _id: projectId,
        workspace: workspaceId,
    });

    if (!project) {
        throw new ApiError( 404, "Project not found in this workspace." );
    }

    project.isArchived = true;

    await project.save();

    res.status(200).json({
        success: true,
        message: "Project deleted successfully.",
    });
});


export const addMemberToProject = asyncHandler (async (req, res) => {
    const safeParams = workspaceProjectMemberParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId, memberId } = safeParams.data;

    const workspaceMember =  await WorkspaceMember.findOne ({
        _id : memberId ,
        workspace : workspaceId ,
    });

    if (!workspaceMember) {
        throw new ApiError( 404, "Member not found in this workspace." );
    }
     const project = await Project.findOne({
        _id: projectId,
        workspace: workspaceId,
    });

    if (!project) {
        throw new ApiError( 404, "Project not found in this workspace." );
    }

    const existingProjectMember = await ProjectMember.findOne({
        project: projectId,
        user: workspaceMember.user,
    });

    if (existingProjectMember) {
        throw new ApiError( 409, "User is already a member of this project." );
    }

    const projectMember = await ProjectMember.create({
        project: projectId,
        user: workspaceMember.user,
        addedBy: req.user._id,
    });

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MEMBER_ADDED",
        metadata: {
            scope: "project",
            projectMemberId: projectMember._id,
            userId: workspaceMember.user,
        },
    });

    res.status(201).json({
        success: true,
        message: "Member added to project successfully.",
        projectMember,
    });

});


export const removeMemberFromProject = asyncHandler (async (req, res) => {
    const safeParams = workspaceProjectMemberParamsSchema.safeParse(req.params);

    if (!safeParams.success) {
        throwValidationError(safeParams);
    }

    const { workspaceId, projectId, memberId } = safeParams.data;

    const workspaceMember =  await WorkspaceMember.findOne ({
        _id : memberId ,
        workspace : workspaceId ,
    });

    if (!workspaceMember) {
        throw new ApiError( 404, "Member not found in this workspace." );
    }
     const project = await Project.findOne({
        _id: projectId,
        workspace: workspaceId,
    });

    if (!project) {
        throw new ApiError( 404, "Project not found in this workspace." );
    }

    const existingProjectMember = await ProjectMember.findOne({
        project: projectId,
        user: workspaceMember.user,
    });

    if (!existingProjectMember) {
        throw new ApiError( 404, "No user found" );
    }

    await existingProjectMember.deleteOne ();

    await logActivity({
        workspace: workspaceId,
        project: projectId,
        actor: req.user._id,
        action: "MEMBER_REMOVED",
        metadata: {
            scope: "project",
            projectMemberId: existingProjectMember._id,
            userId: workspaceMember.user,
        },
    });

    res.status (200).json ( {
        success: true ,
        message : "User removed from project successfully"
    })

});
