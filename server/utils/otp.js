
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

// Generate a secure 6-digit OTP
export const generateOTP = () => {
    return randomInt(100000, 1000000).toString();
};

// Hash OTP before saving it in the database
export const hashOTP = async (otp) => {
    return await bcrypt.hash(otp, 10);
};

// Verify submitted OTP
export const verifyOTP = async (otp, otpHash) => {
    return await bcrypt.compare(otp, otpHash);
};
