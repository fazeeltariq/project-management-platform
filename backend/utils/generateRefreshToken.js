import jwt from "jsonwebtoken";

const generateRefreshToken = (userId) => {
    return jwt.sign(
        {
            userId,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: "30d",
        }
    );
};

export default generateRefreshToken;