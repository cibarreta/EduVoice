const multer = require("multer");
const path = require("path");
const {
    PROFILE_PICTURE_EXTENSIONS,
    MAX_PROFILE_PICTURE_SIZE
} = require("../services/profilePictures");
const { isValidCsrfToken, submittedCsrfToken } = require("./csrf");

const INVALID_IMAGE_MESSAGE = "Choose a JPEG, PNG, or WebP profile picture.";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_PROFILE_PICTURE_SIZE,
        files: 1,
        fields: 5
    },
    fileFilter(req, file, callback) {
        const expectedExtension = PROFILE_PICTURE_EXTENSIONS[file.mimetype];
        const extension = path.extname(file.originalname).toLowerCase();
        const extensionMatches = expectedExtension === extension ||
            expectedExtension === ".jpg" && extension === ".jpeg";

        if (!expectedExtension || !extensionMatches) {
            return callback(new Error(INVALID_IMAGE_MESSAGE));
        }
        callback(null, true);
    }
});

function uploadProfilePicture(req, res, next) {
    upload.single("profile_picture")(req, res, (error) => {
        if (!error) {
            if (!isValidCsrfToken(submittedCsrfToken(req), req.session.csrfToken)) {
                return res.status(403).render("errors/403", {
                    user: req.session.user || null,
                    message: "This request could not be verified. Reload the page and try again."
                });
            }
            return next();
        }

        if (error instanceof multer.MulterError) {
            const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Profile pictures must be 2 MB or smaller."
                : "Upload one profile picture at a time.";
            return res.status(status).render("errors/400", {
                user: req.session.user || null,
                message
            });
        }

        if (error.message === INVALID_IMAGE_MESSAGE) {
            return res.status(400).render("errors/400", {
                user: req.session.user || null,
                message: error.message
            });
        }

        next(error);
    });
}

module.exports = uploadProfilePicture;
