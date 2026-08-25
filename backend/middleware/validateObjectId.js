import mongoose from "mongoose";
import ApiError from "../errors/ApiError.js";

const validateObjectId = (paramName = "id") => {
    return (req, res, next) => {
        const id = req.params[paramName];

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw new ApiError(400, `Invalid ${paramName}.`);
        }

        next();
    };
};

export default validateObjectId;