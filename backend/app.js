import express from "express";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middleware/errorMiddleware.js";
import { corsMiddleware } from "./middleware/corsMiddleware.js";
import ApiError from "./errors/ApiError.js";

import userRoutes  from "./routes/userRoutes.js";
import workSpaceRoutes from "./routes/workSpaceRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import milestoneRoutes from "./routes/milestoneRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";
import resourceAllocationRoutes from "./routes/resourceAllocationRoutes.js";
import onboardingRoutes from "./routes/onboardingRoutes.js";
import operationsRoutes from "./routes/operationsRoutes.js";
 
const app = express ();
app.set("trust proxy", 1);


app.use(corsMiddleware);
app.use(express.json( {limit: "10kb" })); 
app.use (cookieParser ());


app.use ("/api/users", userRoutes);
app.use ("/api/workspace" , workSpaceRoutes);
app.use ("/api/projects", projectRoutes);
app.use ("/api/tasks", taskRoutes);
app.use ("/api/milestones", milestoneRoutes);
app.use ("/api/comments", commentRoutes);
app.use ("/api/activity", activityRoutes);
app.use ("/api/resources", resourceRoutes);
app.use ("/api/resource-allocations", resourceAllocationRoutes);
app.use ("/api/onboarding", onboardingRoutes);
app.use ("/api/operations", operationsRoutes);


app.use((req, res, next) => {
    next(new ApiError(404, "Route not found"));
});

app.use (errorHandler);


export default app;
