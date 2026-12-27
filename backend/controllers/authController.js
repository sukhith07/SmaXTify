const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const adminAuth = require("../config/firebase");


// ============================
// Register User
// ============================

const registerUser = async (
  req,
  res
) => {
  try {
    const {
      name,
      email,
      password,
    } = req.body;

    const userExists =
      await User.findOne({
        email,
      });

    if (userExists) {
      return res.status(400).json({
        message:
          "User already exists",
      });
    }

    const hashedPassword =
      await bcrypt.hash(
        password,
        10
      );

    const user =
      await User.create({
        name,
        email,
        password:
          hashedPassword,
        provider: "local",
      });

    res.status(201).json({
      message:
        "User Registered Successfully",
      user,
    });
  } catch (error) {
    res.status(500).json({
      message:
        error.message,
    });
  }
};


// ============================
// Login User
// ============================

const loginUser = async (
  req,
  res
) => {
  try {
    const {
      email,
      password,
    } = req.body;

    const user =
      await User.findOne({
        email,
      });

    if (!user) {
      return res.status(400).json({
        message:
          "Invalid Email",
      });
    }

    if (
      user.provider ===
      "google"
    ) {
      return res.status(400).json({
        message:
          "Please continue with Google",
      });
    }

    const isMatch =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!isMatch) {
      return res.status(400).json({
        message:
          "Invalid Password",
      });
    }

    const token =
      jwt.sign(
        {
          id: user._id,
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "7d",
        }
      );

    res.status(200).json({
      message:
        "Login Successful",
      token,
      user,
    });
  } catch (error) {
    res.status(500).json({
      message:
        error.message,
    });
  }
};


// ============================
// Google Login
// ============================

const googleLogin = async (
  req,
  res
) => {
  try {
    const {
      idToken,
    } = req.body;

    const decodedToken =
      await adminAuth.verifyIdToken(
        idToken
      );

    const {
      uid,
      email,
      name,
      picture,
    } = decodedToken;

    let user =
      await User.findOne({
        email,
      });

    if (!user) {
      user =
        await User.create({
          name,
          email,
          provider:
            "google",
          googleId: uid,
          photo: picture,
        });
    }

    const token =
      jwt.sign(
        {
          id: user._id,
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "7d",
        }
      );

    res.status(200).json({
      message:
        "Google Login Successful",
      token,
      user,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message:
        "Google Authentication Failed",
    });
  }
};


// ============================
// Get Current User
// ============================

const getCurrentUser = async (
  req,
  res
) => {
  try {
    const user =
      await User.findById(
        req.user.id
      ).select(
        "-password -resetOTP -resetOTPExpire"
      );

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          "User not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error(
      "Get Current User Error:",
      error
    );

    res.status(500).json({
      success: false,
      message:
        "Failed to load current user",
    });
  }
};


// ============================
// Send OTP
// ============================

const sendOTP = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    if (!process.env.RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not configured");
      return res.status(500).json({
        message: "Email service is not configured"
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "Email not registered"
      });
    }

    const otp = require("crypto").randomInt(100000, 1000000).toString();

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "SmaXTify <onboarding@resend.dev>",
        to: [user.email],
        subject: "SmaXTify Password Reset OTP",
        html: `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:25px;color:#333;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">

    <h2 style="color:#2563eb;text-align:center;margin-bottom:5px;">
      SmaXTify
    </h2>

    <p style="text-align:center;color:#6b7280;font-size:13px;margin-top:0;">
      SMART EXPENSE TRACKER
    </p>

    <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;">

    <h3 style="color:#111827;">Password Reset Request</h3>

    <p>Hello <b>${user.name || "there"}</b>,</p>

    <p>
      We received a request to reset the password for your
      SmaXTify account. To continue, please use the verification
      code below.
    </p>

    <div style="text-align:center;margin:30px 0;padding:20px;background-color:#eff6ff;border-radius:10px;">
      <p style="margin:0 0 12px;color:#374151;font-size:14px;">
        Your verification code
      </p>

      <h1 style="letter-spacing:8px;color:#2563eb;margin:0;font-size:32px;">
        ${otp}
      </h1>
    </div>

    <p style="color:#dc2626;font-weight:bold;">
      This verification code expires in 5 minutes.
    </p>

    <h4 style="color:#111827;">Important Security Information</h4>

    <ul style="color:#4b5563;line-height:1.8;padding-left:20px;">
      <li>Never share this verification code with anyone.</li>
      <li>SmaXTify will never ask you to disclose your OTP or password.</li>
      <li>Only enter this code on the official SmaXTify password reset page.</li>
      <li>If the code expires, request a new one.</li>
    </ul>

    <p style="color:#4b5563;line-height:1.7;">
      If you did not request a password reset, you can safely ignore
      this email. Your password will remain unchanged.
    </p>

    <hr style="border:none;border-top:1px solid #e5e7eb;margin:25px 0;">

    <p style="font-size:13px;color:#6b7280;text-align:center;">
      Thank you for using <b>SmaXTify</b>.
      <br>
      Spend smarter | Save better.
    </p>

    <p style="font-size:11px;color:#9ca3af;text-align:center;">
      This is an automated security email. Please do not reply to this message.
    </p>

  </div>
`
      })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("Resend email API error:", response.status, result);
      return res.status(502).json({
        message: "Unable to send OTP email. Check the email service configuration."
      });
    }

    user.resetOTP = otp;
    user.resetOTPExpire = Date.now() + 5 * 60 * 1000;
    await user.save();

    return res.status(200).json({
      message: "OTP sent successfully"
    });
  } catch (error) {
    console.error("Send OTP Error:", error.message);
    return res.status(500).json({
      message: "Failed to send OTP"
    });
  }
};
// ============================
// Verify OTP
// ============================

const verifyOTP = async (
  req,
  res
) => {
  try {
    const {
      email,
      otp,
    } = req.body;

    const user =
      await User.findOne({
        email,
      });

    if (!user) {
      return res.status(404).json({
        message:
          "User not found",
      });
    }

    if (
      user.resetOTP !== otp ||
      user.resetOTPExpire <
        Date.now()
    ) {
      return res.status(400).json({
        message:
          "Invalid or Expired OTP",
      });
    }

    res.status(200).json({
      message:
        "OTP Verified Successfully",
    });
  } catch (error) {
    res.status(500).json({
      message:
        error.message,
    });
  }
};


// ============================
// Reset Password
// ============================

const resetPassword = async (
  req,
  res
) => {
  try {
    const {
      email,
      otp,
      password,
    } = req.body;

    const user =
      await User.findOne({
        email,
      });

    if (!user) {
      return res.status(404).json({
        message:
          "User not found",
      });
    }

    if (
      user.resetOTP !== otp ||
      user.resetOTPExpire <
        Date.now()
    ) {
      return res.status(400).json({
        message:
          "Invalid or Expired OTP",
      });
    }

    const hashedPassword =
      await bcrypt.hash(
        password,
        10
      );

    user.password =
      hashedPassword;

    user.provider =
      "local";

    user.resetOTP = null;

    user.resetOTPExpire =
      null;

    await user.save();

    res.status(200).json({
      message:
        "Password Reset Successfully",
    });
  } catch (error) {
    res.status(500).json({
      message:
        error.message,
    });
  }
};


module.exports = {
  registerUser,
  loginUser,
  googleLogin,
  getCurrentUser,
  sendOTP,
  verifyOTP,
  resetPassword,
};
