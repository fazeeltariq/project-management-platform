import { ProjectMember } from "../models/projectMemberModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireProjectMember = asyncHandler(async (req, res, next) => {
    const { projectId } = req.params;

    // Workspace owner/admin can access all projects
    if (  req.workspaceMembership.role === "owner" || req.workspaceMembership.role === "admin" ) {
        return next();
    }

    const projectMember = await ProjectMember.findOne({
        project: projectId,
        user: req.user._id,
    });

    if (!projectMember) {
        throw new ApiError( 403, "You are not a member of this project." );
    }

    req.projectMembership = projectMember;

    next();
});
