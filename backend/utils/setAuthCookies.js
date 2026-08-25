const commonCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
};

export const setAccessTokenCookie = (res, accessToken) => {
    res.cookie("accessToken", accessToken, {
        ...commonCookieOptions,
        maxAge: 15 * 60 * 1000,
    });
};

export const setRefreshTokenCookie = (res, refreshToken) => {
    res.cookie("refreshToken", refreshToken, {
        ...commonCookieOptions,
        maxAge: 30 * 24 * 60 * 60 * 1000,
    });
};


export const setAuthCookies = (res, accessToken, refreshToken) => {
    setAccessTokenCookie(res, accessToken);
    setRefreshTokenCookie(res, refreshToken);
};

export const clearAuthCookies = (res) => {
    res.clearCookie("accessToken", commonCookieOptions);
    res.clearCookie("refreshToken", commonCookieOptions);

}

