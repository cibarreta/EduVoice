const express = require("express");
const router = express.Router();
const { authorizeRoles } = require("../middleware/authMiddleware");
const uploadProfilePicture = require("../middleware/uploadProfilePicture");
const profilePictureController = require("../controllers/profilePictureController");

const activeUser = authorizeRoles("student", "staff", "admin");

router.get("/profile/picture", activeUser, profilePictureController.getCurrent);
router.post(
    "/profile/picture",
    activeUser,
    uploadProfilePicture,
    profilePictureController.update
);

module.exports = router;
