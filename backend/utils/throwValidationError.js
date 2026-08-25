import ApiError from "../errors/ApiError.js";

export function throwValidationError (safeInput) {
    let errors = safeInput.error.issues.map ( (issue) => {
            return {
                field:  issue.path.join ("."),
                message: issue.message
            }
        });

    throw new ApiError ( 400 ,"Validation failed" , errors);
}
