(function () {
    "use strict";

    const ADMIN_LOGIN_PAGE = "/admin-login.html";
    const STUDENT_LOGIN_PAGE = "/student-login.html";
    const ADMIN_PAGES = [
        "admin-dashboard.html", "add-question.html", "view-question.html",
        "create-test.html", "view-tests.html", "test-details.html",
        "career-paths.html", "students.html", "view-students.html",
        "student-details.html", "results.html", "manage-resources.html"
    ];
    const STUDENT_PAGES = [
        "student-dashboard.html", "available-tests.html", "take-assessment.html",
        "take-test.html", "student-test.html", "assessment-result.html",
        "result.html", "student-results.html", "career-paths-student.html",
        "learning-roadmap.html", "student-profile.html"
    ];
    const COMPAT_KEYS = ["token", "user", "userId", "name", "role"];

    document.addEventListener("DOMContentLoaded", initializeAuth);

    function initializeAuth() {
        const page = getCurrentPage();

        const adminForm = document.getElementById("adminLoginForm");
        if (adminForm) {
            adminForm.addEventListener("submit", (e) => handleLogin(e, {
                endpoint: "/api/auth/admin/login",
                role: "ADMIN",
                emailId: "adminEmail",
                passwordId: "adminPassword",
                messageId: "adminMessage",
                buttonId: "adminLoginBtn",
                defaultName: "Admin",
                buttonReset: '<i class="bi bi-box-arrow-in-right"></i><span>Admin Login</span>',
                successText: "Admin login successful. Loading dashboard...",
                redirectTo: "/admin-dashboard.html",
                prefetch: (token) => prefetchAdminDashboardAtLogin(token)
            }));
        }

        const loginForm = document.getElementById("loginForm");
        if (loginForm) {
            loginForm.addEventListener("submit", (e) => handleLogin(e, {
                endpoint: "/api/auth/login",
                role: "STUDENT",
                emailId: "email",
                passwordId: "password",
                messageId: "loginMessage",
                buttonId: "loginBtn",
                defaultName: "Student",
                buttonReset: '<i class="bi bi-box-arrow-in-right"></i><span>Student Login</span>',
                successText: "Login successful. Loading dashboard...",
                redirectTo: "/student-dashboard.html",
                prefetch: (token, id) => prefetchStudentDashboardAtLogin(token, id)
            }));
        }

        const registerForm = document.getElementById("registerForm");
        if (registerForm) registerForm.addEventListener("submit", handleRegister);

        bindPasswordToggle("togglePassword", "adminPassword");
        bindPasswordToggle("toggleStudentPassword", "password");
        bindPasswordToggle("toggleRegisterPassword", "password");

        setupLogout();
        if (ADMIN_PAGES.includes(page)) protectAdminPage();
        if (STUDENT_PAGES.includes(page)) protectStudentPage();
    }

    function bindPasswordToggle(toggleId, inputId) {
        const toggle = document.getElementById(toggleId);
        const input = document.getElementById(inputId);
        if (!toggle || !input) return;
        toggle.addEventListener("click", () => {
            const isPwd = input.type === "password";
            input.type = isPwd ? "text" : "password";
            toggle.innerHTML = isPwd ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
        });
    }

    async function handleLogin(event, cfg) {
        event.preventDefault();
        const email = document.getElementById(cfg.emailId)?.value.trim().toLowerCase();
        const password = document.getElementById(cfg.passwordId)?.value;
        const message = document.getElementById(cfg.messageId);
        const button = document.getElementById(cfg.buttonId);

        if (!email || !password) {
            showMessage(message, "Email and password are required.", "error");
            return;
        }

        try {
            if (button) {
                button.disabled = true;
                button.innerHTML = '<i class="bi bi-arrow-repeat"></i> Signing in...';
            }

            const response = await fetch(cfg.endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify({ email, password })
            });
            const data = await readResponse(response);

            if (!response.ok) throw new Error(getErrorMessage(data));
            if (!data || !data.token) throw new Error("JWT token was not returned by server.");

            const role = String(data.role || "").toUpperCase();
            if (role !== cfg.role) {
                throw new Error(cfg.role === "ADMIN"
                    ? "This account is not an admin account."
                    : "This account is not a student account.");
            }

            const isAdmin = cfg.role === "ADMIN";
            const prefix = isAdmin ? "admin" : "student";
            if (isAdmin) clearAdminAuthentication(); else clearStudentAuthentication();

            const user = {
                userId: data.userId ?? data.id ?? null,
                name: data.name || cfg.defaultName,
                email: data.email || email,
                role: cfg.role
            };

            localStorage.setItem(prefix + "Token", data.token);
            localStorage.setItem(prefix + "User", JSON.stringify(user));
            localStorage.setItem(prefix + "Id", String(user.userId ?? ""));
            localStorage.setItem(prefix + "Name", user.name);
            localStorage.setItem(prefix + "Email", user.email);
            localStorage.setItem(prefix + "Role", cfg.role);

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(user));
            localStorage.setItem("userId", String(user.userId ?? ""));
            if (!isAdmin) localStorage.setItem("name", user.name);
            localStorage.setItem("role", cfg.role);
            localStorage.removeItem(prefix + "-logout-event");

            try {
                await Promise.race([
                    cfg.prefetch(data.token, user.userId),
                    new Promise((resolve) => setTimeout(resolve, 450))
                ]);
            } catch (err) {
                console.warn(prefix + " prefetch warning:", err);
            }

            window.location.replace(cfg.redirectTo);
        } catch (error) {
            console.error(cfg.role + " login error:", error);
            showMessage(message, error.message || "Unable to login.", "error");
        } finally {
            if (button) {
                button.disabled = false;
                button.innerHTML = cfg.buttonReset;
            }
        }
    }

    async function handleRegister(event) {
        event.preventDefault();
        const name = document.getElementById("name")?.value.trim();
        const email = document.getElementById("email")?.value.trim().toLowerCase();
        const password = document.getElementById("password")?.value;
        const message = document.getElementById("registerMessage") || document.getElementById("message");
        const button = document.getElementById("registerBtn");

        if (!name || !email || !password) {
            showMessage(message, "Please fill all required fields.", "error");
            return;
        }
        if (password.length < 6) {
            showMessage(message, "Password must contain at least 6 characters.", "error");
            return;
        }

        try {
            if (button) {
                button.disabled = true;
                button.innerHTML = '<i class="bi bi-arrow-repeat"></i> Creating Account...';
            }

            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify({ name, email, password })
            });
            const data = await readResponse(response);
            if (!response.ok) throw new Error(getErrorMessage(data));

            setTimeout(() => window.location.replace(STUDENT_LOGIN_PAGE), 800);
        } catch (error) {
            console.error("Registration error:", error);
            showMessage(message, error.message || "Unable to register.", "error");
        } finally {
            if (button) {
                button.disabled = false;
                button.innerHTML = '<i class="bi bi-person-plus"></i><span>Create Account</span>';
            }
        }
    }

    function setupLogout() {
        document.querySelectorAll("#logout, .logout, #logoutBtn, #studentLogout").forEach((button) => {
            if (button.dataset.logoutReady === "true") return;
            button.dataset.logoutReady = "true";
            button.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                logout();
            });
        });
    }

    function logout() {
        const role = getCurrentRole();
        const eventId = Date.now() + "-" + Math.random().toString(36).substring(2);

        if (role === "ADMIN") {
            localStorage.setItem("admin-logout-event", eventId);
            clearAdminAuthentication();
            window.location.replace(ADMIN_LOGIN_PAGE);
            return;
        }
        if (role === "STUDENT") {
            localStorage.setItem("student-logout-event", eventId);
            clearStudentAuthentication();
            window.location.replace(STUDENT_LOGIN_PAGE);
            return;
        }
        clearCompatibilityAuthentication();
        window.location.replace(STUDENT_LOGIN_PAGE);
    }

    window.addEventListener("storage", (event) => {
        const page = getCurrentPage();
        if (event.key === "admin-logout-event" && ADMIN_PAGES.includes(page)) {
            clearAdminAuthentication();
            window.location.replace(ADMIN_LOGIN_PAGE);
        } else if (event.key === "student-logout-event" && STUDENT_PAGES.includes(page)) {
            clearStudentAuthentication();
            window.location.replace(STUDENT_LOGIN_PAGE);
        }
    });

    function protectAdminPage() {
        const token = localStorage.getItem("adminToken");
        const user = getAdminUser();
        if (!token || !user) return window.location.replace(ADMIN_LOGIN_PAGE);
        if (String(user.role).toUpperCase() !== "ADMIN") {
            clearAdminAuthentication();
            return window.location.replace(ADMIN_LOGIN_PAGE);
        }

        const adminName = localStorage.getItem("adminName") || user.name || "Administrator";
        const adminNameEl = document.getElementById("adminName") || document.getElementById("sidebarAdminName");
        const topbarAdminNameEl = document.getElementById("topbarAdminName");
        const sidebarAvatar = document.getElementById("sidebarAvatar");
        if (adminNameEl) adminNameEl.textContent = adminName;
        if (topbarAdminNameEl) topbarAdminNameEl.textContent = adminName;
        if (sidebarAvatar && adminName) sidebarAvatar.textContent = adminName.charAt(0).toUpperCase();
    }

    function protectStudentPage() {
        const token = localStorage.getItem("studentToken");
        const user = getStudentUser();
        if (!token || !user) return window.location.replace(STUDENT_LOGIN_PAGE);
        if (String(user.role).toUpperCase() !== "STUDENT") {
            clearStudentAuthentication();
            return window.location.replace(STUDENT_LOGIN_PAGE);
        }
    }

    function parseStoredJson(key) {
        const value = localStorage.getItem(key);
        if (!value) return null;
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }

    function getAdminUser() {
        return parseStoredJson("adminUser");
    }

    function getStudentUser() {
        const user = parseStoredJson("studentUser");
        if (user) return user;
        const compat = parseStoredJson("user");
        return compat && String(compat.role).toUpperCase() === "STUDENT" ? compat : null;
    }

    function getCurrentRole() {
        const page = getCurrentPage();
        if (ADMIN_PAGES.includes(page)) return "ADMIN";
        if (STUDENT_PAGES.includes(page)) return "STUDENT";
        return String(localStorage.getItem("role") || "").toUpperCase();
    }

    function getToken() {
        const role = getCurrentRole();
        if (role === "ADMIN") return localStorage.getItem("adminToken") || localStorage.getItem("token");
        if (role === "STUDENT") return localStorage.getItem("studentToken") || localStorage.getItem("token");
        return localStorage.getItem("token");
    }

    function authHeaders() {
        const token = getToken();
        const headers = { "Accept": "application/json" };
        if (token) headers["Authorization"] = "Bearer " + token;
        return headers;
    }

    function clearRoleAuth(prefix, role, prefetchKey) {
        ["Token", "User", "Id", "Name", "Email", "Role"].forEach((s) => localStorage.removeItem(prefix + s));
        if (String(localStorage.getItem("role") || "").toUpperCase() === role) {
            clearCompatibilityAuthentication();
        }
        try {
            sessionStorage.removeItem(prefetchKey);
            sessionStorage.removeItem(prefetchKey + "Time");
        } catch {}
    }

    function clearAdminAuthentication() {
        clearRoleAuth("admin", "ADMIN", "adminDashboardPrefetch");
    }

    function clearStudentAuthentication() {
        clearRoleAuth("student", "STUDENT", "studentDashboardPrefetch");
    }

    function clearCompatibilityAuthentication() {
        COMPAT_KEYS.forEach((k) => localStorage.removeItem(k));
    }

    async function readResponse(response) {
        const text = await response.text();
        if (!text) return {};
        try {
            return JSON.parse(text);
        } catch {
            return text;
        }
    }

    function getErrorMessage(data) {
        if (typeof data === "string") return data;
        return data?.message || data?.error || "Authentication failed.";
    }

    function showMessage(element, message, type) {
        if (type === "success") return;
        if (window.AppToast) {
            window.AppToast.error(message);
        }
        if (!element) return;
        element.textContent = message;
        element.className = "auth-message error-message";
    }

    function getCurrentPage() {
        return window.location.pathname.split("/").pop().toLowerCase();
    }

    async function fetchJsonSafe(url, headers, fallback) {
        try {
            const r = await fetch(url, { headers });
            return r.ok ? await r.json() : fallback;
        } catch {
            return fallback;
        }
    }

    async function prefetchStudentDashboardAtLogin(token, studentId) {
        if (!token) return;
        try {
            const headers = { "Accept": "application/json", "Authorization": "Bearer " + token };
            const resultsUrl = studentId ? `/api/student/results/student/${studentId}` : "/api/student/results/my-results";
            const statsUrl = studentId ? `/api/student/stats?studentId=${encodeURIComponent(studentId)}` : "/api/student/stats";

            const [profile, tests, attempts, results, stats] = await Promise.all([
                fetchJsonSafe("/api/student/profile", headers, null),
                fetchJsonSafe("/api/student/tests", headers, []),
                fetchJsonSafe("/api/student/tests/my-attempts", headers, []),
                fetchJsonSafe(resultsUrl, headers, null),
                fetchJsonSafe(statsUrl, headers, null)
            ]);

            if (profile?.name) localStorage.setItem("studentName", profile.name);
            if (profile?.email) localStorage.setItem("studentEmail", profile.email);
            if (profile?.id) localStorage.setItem("studentId", String(profile.id));

            sessionStorage.setItem("studentDashboardPrefetch", JSON.stringify({
                profile,
                tests: Array.isArray(tests) ? tests : (tests ? [tests] : []),
                attempts: Array.isArray(attempts) ? attempts : [],
                results: results ? (Array.isArray(results) ? results : (results.content || [results])) : [],
                stats,
                timestamp: Date.now()
            }));
            sessionStorage.setItem("studentDashboardPrefetchTime", String(Date.now()));
        } catch (e) {
            console.warn("Student dashboard prefetch error:", e);
        }
    }

    async function prefetchAdminDashboardAtLogin(token) {
        if (!token) return;
        try {
            const headers = { "Accept": "application/json", "Authorization": "Bearer " + token };
            const [stats, students] = await Promise.all([
                fetchJsonSafe("/api/admin/students/dashboard-stats", headers, null),
                fetchJsonSafe("/api/admin/students", headers, [])
            ]);
            sessionStorage.setItem("adminDashboardPrefetch", JSON.stringify({
                stats,
                students: Array.isArray(students) ? students : (students?.content || []),
                timestamp: Date.now()
            }));
            sessionStorage.setItem("adminDashboardPrefetchTime", String(Date.now()));
        } catch (e) {
            console.warn("Admin dashboard prefetch error:", e);
        }
    }

    window.getToken = getToken;
    window.authHeaders = authHeaders;
    window.logout = logout;
})();
