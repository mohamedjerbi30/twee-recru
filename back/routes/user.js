const express = require("express");
const router = express.Router();
const userController = require("../controllers/user");
const auth = require("../middleware/auth");

// Auth routes (public)
router.post("/register", userController.createUser);
router.post("/login", userController.loginUser);
router.post("/forgot-password", userController.forgotPassword);
router.post("/verify-reset-code", userController.verifyResetCode);
router.post("/reset-password", userController.resetPassword);

// Token verification (public)
router.get('/verify-token', userController.verifyToken);

// Profile routes (protected) - MUST come before /:id
router.get('/profile', auth, userController.getProfile);
router.put('/profile/update', auth, userController.updateProfile);
router.put('/profile/change-password', auth, userController.changePassword);
router.delete('/profile/delete', auth, userController.deleteAccount);

// User management routes (protected)
router.get("/", auth, userController.getUsers);
router.get("/:id", auth, userController.getUserByid);

module.exports = router;