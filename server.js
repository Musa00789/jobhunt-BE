require("dotenv").config();
const express = require("express");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "supersecret";
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI; // e.g., https://your-backend.com/oauth/google/callback

// 1️⃣ Generate Google OAuth URL
app.get("/auth/google/url", (req, res) => {
  const url =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent(
      "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
    )}` +
    `&access_type=offline` +
    `&prompt=select_account`;

  res.json({ url });
});

// 2️⃣ OAuth callback
app.get("/oauth/google/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("Missing code");

  try {
    // Exchange code for tokens
    const tokenResponse = await axios.post(
      "https://oauth2.googleapis.com/token",
      null,
      {
        params: {
          code,
          client_id: CLIENT_ID,
          client_secret: CLIENT_SECRET,
          redirect_uri: REDIRECT_URI,
          grant_type: "authorization_code",
        },
      },
    );

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    // Optional: fetch user profile
    const profileResponse = await axios.get(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );

    const user = profileResponse.data;

    // Create JWT for mobile app
    const jwtToken = jwt.sign(
      { email: user.email, access_token, refresh_token },
      JWT_SECRET,
      { expiresIn: "1h" }, // adjust as needed
    );

    // You can redirect to a frontend URL with JWT
    res.redirect(`${process.env.MOBILE_REDIRECT_URI}?token=${jwtToken}`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).send("OAuth exchange failed");
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
