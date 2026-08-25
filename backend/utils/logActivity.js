
import { ActivityLog } from "../models/activityLogModel.js";

const logActivity = async ({
    workspace,
    project = null,
    task = null,
    actor,
    action,
    metadata = {},
}) => {
    return await ActivityLog.create({
        workspace,
        project,
        task,
        actor,
        action,
        metadata,
    });
};

export default logActivity;