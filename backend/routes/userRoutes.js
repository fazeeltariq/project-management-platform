import express from "express";
import { loginUser, registerUser, logoutUser,
     refreshAccessToken, getUserProfile } from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router ();


router.post ('/login',  loginUser);
router.post ('/register', registerUser);
router.post ('/logout', logoutUser)
router.post("/refresh", refreshAccessToken);
router.get("/profile", protect, getUserProfile);



export default router;

