const defaultOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
];


const allowedOrigins = () => {
    const configured = process.env.FRONTEND_ORIGINS
        ?.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);

    return new Set(configured?.length ? configured : defaultOrigins);
};


export const corsMiddleware = (req, res, next) => {
    const origin = req.get("origin");

    if (!origin || !allowedOrigins().has(origin)) {
        return next();
    }

    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Credentials", "true");
    res.set("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
    res.set(
        "Access-Control-Allow-Headers",
        req.get("access-control-request-headers") || "Content-Type, Authorization"
    );
    res.vary("Origin");

    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }

    next();
};
