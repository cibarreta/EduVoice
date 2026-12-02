const db = require("../config/database");
const {
    ProfilePictureValidationError,
    storeProfilePicture,
    getProfilePicturePath,
    deleteProfilePicture
} = require("../services/profilePictures");

function profilePath(req) {
    return `/${req.session.user.role}/profile`;
}

exports.getCurrent = async (req, res, next) => {
    try {
        const [rows] = await db.execute(
            "SELECT profile_picture_key FROM users WHERE id = ? AND is_active = 1",
            [req.session.user.id]
        );
        const filePath = rows.length > 0
            ? await getProfilePicturePath(rows[0].profile_picture_key)
            : null;

        if (!filePath) {
            return res.sendStatus(404);
        }

        res.set("Cache-Control", "private, max-age=3600");
        return res.sendFile(filePath, (error) => {
            if (error && !res.headersSent) {
                next(error);
            }
        });
    } catch (error) {
        next(error);
    }
};

exports.update = async (req, res) => {
    if (!req.file) {
        req.session.error = "Choose a profile picture to upload.";
        return res.redirect(profilePath(req));
    }

    let newStorageKey;
    try {
        newStorageKey = await storeProfilePicture(req.file);
        const [rows] = await db.execute(
            "SELECT profile_picture_key FROM users WHERE id = ?",
            [req.session.user.id]
        );
        if (rows.length === 0) {
            throw new Error("The current user account could not be found.");
        }

        await db.execute(
            "UPDATE users SET profile_picture_key = ? WHERE id = ?",
            [newStorageKey, req.session.user.id]
        );
        req.session.user.profile_picture_key = newStorageKey;
        req.session.success = "Profile picture updated successfully.";

        if (rows[0].profile_picture_key) {
            try {
                await deleteProfilePicture(rows[0].profile_picture_key);
            } catch (error) {
                console.error("Unable to remove previous profile picture:", error.message);
            }
        }
        return res.redirect(profilePath(req));
    } catch (error) {
        if (newStorageKey) {
            try {
                await deleteProfilePicture(newStorageKey);
            } catch (cleanupError) {
                console.error("Unable to remove unlinked profile picture:", cleanupError.message);
            }
        }

        if (error instanceof ProfilePictureValidationError) {
            req.session.error = error.message;
        } else {
            console.error("Unable to update profile picture:", error);
            req.session.error = "Unable to update your profile picture.";
        }
        return res.redirect(profilePath(req));
    }
};
