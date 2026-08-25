import { User } from "../models/userModel.js";
import ApiError from "../errors/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { loginSchema, registerSchema } from "../validations/authValidate.js";
import { throwValidationError } from "../utils/throwValidationError.js";
import generateRefreshToken from "../utils/generateRefreshToken.js";
import generateAccessToken from "../utils/generateAccessToken.js";
import { setAuthCookies, setAccessTokenCookie ,clearAuthCookies } from "../utils/setAuthCookies.js";
import jwt from "jsonwebtoken";


export const loginUser = asyncHandler(async (req, res) => {
    const safeInput = loginSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { email, password } = safeInput.data;

    const user = await User.findOne({ email }).select("+password");

    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    if (!user.verified) {
        throw new ApiError(401, "Email is not verified");
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
        throw new ApiError(401, "Invalid email or password");
    }

    const accessToken = generateAccessToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    setAuthCookies(res, accessToken, refreshToken);

    res.status(200).json({
        success: true,
        message: "Login successful.",
    });
});


export const registerUser = asyncHandler(async (req, res) => {
    const safeInput = registerSchema.safeParse(req.body);

    if (!safeInput.success) {
        throwValidationError(safeInput);
    }

    const { name, email, password } = safeInput.data;

    const isExist = await User.findOne({ email });

    if (isExist) {
        throw new ApiError(409, "Email already exists.");
    }

    await User.create({ name, email, password, });

    res.status(201).json({
        success: true,
        message: "Registration successful.",
    });
});


export const logoutUser = asyncHandler(async (req, res) => {
    clearAuthCookies(res);

    res.status(200).json({
        success: true,
        message: "Logged out successfully.",
    });
});


export const getUserProfile = asyncHandler ( async (req, res) => {
    res.status (200).json ( {
        success: true, 
        user: req.user ,
    })
});


export const refreshAccessToken = asyncHandler(async (req, res) => {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
        throw new ApiError(401, "Refresh token is missing.");
    }

    const decoded = jwt.verify(
        refreshToken,
        process.env.REFRESH_TOKEN_SECRET
    );

    const user = await User.findById(decoded.userId);

    if (!user) {
        throw new ApiError(401, "Please login again.");
    }

    const newAccessToken = generateAccessToken(user._id);

    setAccessTokenCookie(res, newAccessToken);

    res.status(200).json({
        success: true,
        message: "Access token refreshed.",
    });
});
