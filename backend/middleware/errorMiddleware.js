export const errorHandler = (error, req, res, next) => {

    let statusCode = error.statusCode || 500;
    let message = error.message || "Internal Server Error";
    let errors = error.errors || [];

    if (error.name === "JsonWebTokenError") {
        statusCode = 401;
        message = "Invalid token.";
    }

    if (error.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Token has expired.";
    }

    if (error.code === 11000) {
        statusCode = 409;

        const field = Object.keys(error.keyPattern || {})[0];

        message = field ? `${field.charAt(0).toUpperCase() + field.slice(1)} already exists.` : "Resource already exists.";
    }

    if (error.name === "CastError") {
        statusCode = 400;
        message = "Invalid resource id.";
    }

    res.status(statusCode).json({
        success: false,
        message,
        errors: errors.length ? errors : undefined,
        stack: process.env.NODE_ENV === "production" ? undefined : error.stack,
    });
};