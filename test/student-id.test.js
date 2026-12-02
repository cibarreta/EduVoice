const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const db = require("../src/config/database");
const studentController = require("../src/controllers/studentController");

const originalExecute = db.execute;

afterEach(() => {
    db.execute = originalExecute;
});

function createResponse() {
    return {
        destination: null,
        redirect(destination) {
            this.destination = destination;
            return this;
        }
    };
}

test("saves a student's ID and refreshes the session value", async () => {
    let query;
    let values;
    db.execute = async (sql, params) => {
        query = sql;
        values = params;
        return [{ affectedRows: 1 }];
    };

    const req = {
        body: { student_id: "  STU-123  " },
        session: { user: { id: 8 } }
    };
    const res = createResponse();

    await studentController.updateStudentId(req, res);

    assert.match(query, /UPDATE users SET student_id/);
    assert.deepEqual(values, ["STU-123", 8]);
    assert.equal(req.session.user.student_id, "STU-123");
    assert.equal(req.session.success, "Student ID saved successfully.");
    assert.equal(res.destination, "/student/profile");
});

test("reports a duplicate student ID without changing the session", async () => {
    db.execute = async () => {
        throw Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
    };

    const req = {
        body: { student_id: "STU-123" },
        session: { user: { id: 8, student_id: null } }
    };
    const res = createResponse();

    await studentController.updateStudentId(req, res);

    assert.equal(req.session.user.student_id, null);
    assert.equal(
        req.session.error,
        "That Student ID is already registered to another account."
    );
    assert.equal(res.destination, "/student/profile");
});

test("rejects student IDs longer than the database column limit", async () => {
    let queryCalled = false;
    db.execute = async () => {
        queryCalled = true;
        return [{ affectedRows: 1 }];
    };

    const req = {
        body: { student_id: "x".repeat(51) },
        session: { user: { id: 8 } }
    };
    const res = createResponse();

    await studentController.updateStudentId(req, res);

    assert.equal(queryCalled, false);
    assert.equal(req.session.error, "Student ID must be 50 characters or fewer.");
    assert.equal(res.destination, "/student/profile");
});
