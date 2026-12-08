
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "../config/prisma.js";
import { generateOTP, hashOTP, verifyOTP } from "../utils/otp.js";
import { sendEmail } from "../utils/email.js";
import jwt from "jsonwebtoken";

const timingSafeStringEquals = (value, expected) => {
    if (typeof value !== "string" || typeof expected !== "string") {
        return false;
    }

    const valueBuffer = Buffer.from(value);
    const expectedBuffer = Buffer.from(expected);
    return (
        valueBuffer.length === expectedBuffer.length &&
        timingSafeEqual(valueBuffer, expectedBuffer)
    );
};

const syncConfiguredAdmin = async (email, password) => {
    const existingUser = await prisma.user.findUnique({
        where: { email },
    });

    if (existingUser && existingUser.role !== "ADMIN") {
        throw new Error(
            "Configured administrator email is assigned to a non-admin account"
        );
    }

    const fullName =
        process.env.ADMIN_FULL_NAME?.trim() ||
        existingUser?.fullName ||
        "Administrator";

    if (!existingUser) {
        return prisma.user.create({
            data: {
                fullName,
                email,
                password: await bcrypt.hash(password, 10),
                role: "ADMIN",
                isEmailVerified: true,
                emailVerifiedAt: new Date(),
            },
        });
    }

    const passwordMatches = await bcrypt.compare(password, existingUser.password);
    if (
        existingUser.fullName === fullName &&
        passwordMatches &&
        existingUser.isEmailVerified &&
        existingUser.emailVerifiedAt
    ) {
        return existingUser;
    }

    const data = {
        fullName,
        isEmailVerified: true,
        emailVerifiedAt: existingUser.emailVerifiedAt || new Date(),
    };
    if (!passwordMatches) {
        data.password = await bcrypt.hash(password, 10);
    }

    return prisma.user.update({
        where: { userId: existingUser.userId },
        data,
    });
};

const createLoginResponse = (user) => {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        throw new Error("JWT_SECRET is not configured");
    }

    const token = jwt.sign(
        {
            userId: user.userId,
            email: user.email,
        },
        jwtSecret,
        { expiresIn: "1d" }
    );

    return {
        message: "Login successful",
        token,
        user: {
            userId: user.userId,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
        },
    };
};

export const registerUser = async ({
    fullName,
    email,
}) => {
    if (!fullName || !email) {
        throw new Error("Full name and email are required");
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check whether account already exists
    const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });

    if (existingUser) {
        throw new Error(
            existingUser.isEmailVerified
                ? "ACCOUNT_EXISTS"
                : "EMAIL_NOT_VERIFIED"
        );
    }

    // Create a temporary student record so OTP verification can be handled
    // before the remaining profile details and password are collected.
    const hashedPassword = await bcrypt.hash(`pending_${Date.now()}_${normalizedEmail}`, 10);
    const otp = generateOTP();
    const otpHash = await hashOTP(otp);

    // Save user and OTP together
    const user = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
            data: {
                fullName: fullName.trim(),
                email: normalizedEmail,
                password: hashedPassword,
            },
        });

        await tx.emailOTP.create({
            data: {
                userId: newUser.userId,
                otpHash,
                expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            },
        });

        return newUser;
    });

    // Send OTP email
    let emailSent = false;

    try {
        await sendEmail(
            normalizedEmail,
            "Workshop Registration - Email Verification",
            `
                <h2>Welcome, ${fullName}!</h2>
                <p>Your email verification OTP is:</p>
                <h1>${otp}</h1>
                <p>This OTP expires in 5 minutes.</p>
                <p>Please do not share this OTP with anyone.</p>
            `
        );

        emailSent = true;
    } catch (error) {
        console.error("OTP email delivery failed:", error.message);
    }

    return {
        userId: user.userId,
        email: user.email,
        emailSent,
        message: emailSent
            ? "OTP sent to your email."
            : "OTP email could not be sent. Please request a new OTP.",
    };
};
export const verifyUserOTP = async ({ email, otp }) => {
    if (!email || !otp) {
        throw new Error("Email and OTP are required");
    }

    if (!/^\d{6}$/.test(String(otp))) {
        throw new Error("Enter a valid 6-digit OTP");
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });

    if (!user) {
        throw new Error("User not found");
    }

    if (user.isEmailVerified) {
        throw new Error("Email is already verified. Please log in.");
    }

    const otpRecord = await prisma.emailOTP.findFirst({
        where: {
            userId: user.userId,
            isUsed: false,
        },
        orderBy: {
            createdAt: "desc",
        },
    });

    if (!otpRecord) {
        throw new Error("No active OTP found. Please request a new OTP.");
    }

    if (otpRecord.attempts >= 5) {
        throw new Error("Maximum OTP attempts reached. Request a new OTP.");
    }

    if (otpRecord.expiresAt < new Date()) {
        await prisma.emailOTP.update({
            where: { otpId: otpRecord.otpId },
            data: { isUsed: true },
        });

        throw new Error("OTP expired. Please request a new OTP.");
    }

    const isValid = await verifyOTP(
        String(otp),
        otpRecord.otpHash
    );

    if (!isValid) {
        await prisma.emailOTP.update({
            where: { otpId: otpRecord.otpId },
            data: { attempts: { increment: 1 } },
        });

        throw new Error("Incorrect OTP");
    }

    await prisma.emailOTP.update({
            where: { otpId: otpRecord.otpId },
            data: { isUsed: true },
        });

    // Generate JWT after successful email verification
    const token = jwt.sign(
        {
            userId: user.userId,
            email: user.email,
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );

    return {
        message: "Email verified successfully!",
        token,
        user: {
            userId: user.userId,
            fullName: user.fullName,
            email: user.email,
        },
    };
};

export const completeRegistration = async ({
    token,
    fullName,
    email,
    phone,
    password,
    collegeName,
    department,
    currentSemester,
}) => {
    if (!token) {
        throw new Error("Please verify your email before completing registration");
    }
    if (!fullName || !email || !password || !collegeName || !department || !currentSemester) {
        throw new Error("All required fields must be filled");
    }
    if (password.length < 8) {
        throw new Error("Password must contain at least 8 characters");
    }

    const semester = Number(currentSemester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        throw new Error("Please select a valid semester (1-8)");
    }

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        throw new Error("Verification session expired. Please verify your email again.");
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (payload.email !== normalizedEmail) {
        throw new Error("Verified email does not match this registration");
    }

    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });
    if (!user) {
        throw new Error("User not found");
    }
    if (user.userId !== payload.userId) {
        throw new Error("Invalid verification session");
    }
    if (user.isEmailVerified) {
        throw new Error("ACCOUNT_EXISTS");
    }

    const usedOtp = await prisma.emailOTP.findFirst({
        where: { userId: user.userId, isUsed: true },
        orderBy: { createdAt: "desc" },
    });
    if (!usedOtp) {
        throw new Error("Please verify your email with OTP before registering");
    }

    const normalizedPhone = phone?.trim() || null;
    if (normalizedPhone) {
        const existingPhoneUser = await prisma.user.findUnique({
            where: { phone: normalizedPhone },
            select: { userId: true },
        });
        if (existingPhoneUser && existingPhoneUser.userId !== user.userId) {
            throw new Error("This phone number is already registered. Please use another phone number.");
        }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    try {
        await prisma.user.update({
            where: { userId: user.userId },
            data: {
                fullName: fullName.trim(),
                phone: normalizedPhone,
                password: hashedPassword,
                collegeName: collegeName.trim(),
                department: department.trim(),
                currentSemester: semester,
                isEmailVerified: true,
                emailVerifiedAt: new Date(),
            },
        });
    } catch (error) {
        const target = error?.meta?.target;
        if (
            error?.code === "P2002" &&
            String(target || "").toLowerCase().includes("phone")
        ) {
            throw new Error("This phone number is already registered. Please use another phone number.");
        }
        throw error;
    }

    const authToken = jwt.sign(
        { userId: user.userId, email: normalizedEmail },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );

    return {
        message: "Registration completed successfully.",
        token: authToken,
        user: { userId: user.userId, fullName: fullName.trim(), email: normalizedEmail },
    };
};

export const resendUserOTP = async ({ email }) => {
    if (!email) {
        throw new Error("Email is required");
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });

    if (!user) {
        throw new Error("User not found. Please register first.");
    }

    if (user.isEmailVerified) {
        throw new Error("Email is already verified. Please log in.");
    }

    const otp = generateOTP();
    const otpHash = await hashOTP(otp);

    await prisma.$transaction(async (tx) => {
        await tx.emailOTP.updateMany({
            where: {
                userId: user.userId,
                isUsed: false,
            },
            data: { isUsed: true },
        });

        await tx.emailOTP.create({
            data: {
                userId: user.userId,
                otpHash,
                expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            },
        });
    });

    await sendEmail(
        normalizedEmail,
        "Your New Workshop Verification OTP",
        `
      <h2>Email Verification</h2>
      <p>Your new OTP is:</p>
      <h1>${otp}</h1>
      <p>This OTP expires in 5 minutes.</p>
    `
    );

    return {
        message: "OTP sent to your email."
    };
};

export const loginUser = async ({ email, password }) => {
    if (!email || !password) {
        throw new Error("Email and password are required");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

    if (configuredAdminEmail && normalizedEmail === configuredAdminEmail) {
        const configuredAdminPassword = process.env.ADMIN_PASSWORD;
        if (
            !configuredAdminPassword ||
            !timingSafeStringEquals(password, configuredAdminPassword)
        ) {
            throw new Error("Invalid email or password");
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        const admin = await syncConfiguredAdmin(
            configuredAdminEmail,
            configuredAdminPassword
        );
        return createLoginResponse(admin);
    }

    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
    });

    if (!user) {
        throw new Error("Invalid email or password");
    }

    if (!user.isEmailVerified) {
        throw new Error("Please verify your email before logging in");
    }

    const passwordMatch = await bcrypt.compare(
        password,
        user.password
    );

    if (!passwordMatch) {
        throw new Error("Invalid email or password");
    }

    return createLoginResponse(user);
};

export const loginAdminUser = async (credentials) => {
    let loginResponse;
    try {
        loginResponse = await loginUser(credentials);
    } catch (error) {
        if (
            error instanceof Error &&
            [
                "Email and password are required",
                "Invalid email or password",
                "Please verify your email before logging in",
            ].includes(error.message)
        ) {
            throw new Error("ADMIN_LOGIN_FAILED");
        }
        throw error;
    }

    const email = credentials.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
        where: { email },
    });

    if (
        !user ||
        user.role !== "ADMIN" ||
        !user.isEmailVerified ||
        !(await bcrypt.compare(credentials.password, user.password))
    ) {
        throw new Error("ADMIN_LOGIN_FAILED");
    }

    return loginResponse;
};
