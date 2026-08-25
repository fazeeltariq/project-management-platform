import { WorkspaceMember } from "../models/workSpaceMemberModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireWorkspaceRole = (...allowedRoles) => {

    return asyncHandler(async (req, res, next) => {

        const { workspaceId } = req.params;

        const membership = await WorkspaceMember.findOne({  workspace: workspaceId,  user: req.user._id, });

        if (!membership) {
            throw new ApiError( 403,"You are not a member of this workspace." );
        }

        if (!allowedRoles.includes(membership.role)) {
            throw new ApiError( 403, "You are not allowed to perform this operation." );
        }

        req.workspaceMembership = membership;

        next();
    });
};