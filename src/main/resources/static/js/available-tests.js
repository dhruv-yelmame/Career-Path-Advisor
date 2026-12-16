document.addEventListener("DOMContentLoaded", function () {

    const sidebar = document.getElementById("studentSidebar");
    const menuBtn = document.getElementById("studentMenuBtn");
    const logoutBtn = document.getElementById("studentLogout");
    const container = document.getElementById("testsContainer");
    const emptyState = document.getElementById("emptyTestsState") || document.getElementById("emptyState");
    const searchInput = document.getElementById("searchTestsInput");
    const statusFilter = document.getElementById("statusFilterSelect");
    const totalCountEl = document.getElementById("totalTestsCount");

    let allTests = [];
    let completedTestIds = new Set();

    if (menuBtn && sidebar) {
        menuBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", (e) => {
            if (typeof window.handleStudentLogout === "function") {
                window.handleStudentLogout(e);
            }
        });
    }

    const filterTabsContainer = document.getElementById("testFilterTabs");
    let currentTabFilter = "ALL";

    loadAvailableTests();

    searchInput?.addEventListener("input", filterAndRender);
    statusFilter?.addEventListener("change", () => {
        currentTabFilter = statusFilter.value;
        syncTabButtons(currentTabFilter);
        filterAndRender();
    });

    if (filterTabsContainer) {
        filterTabsContainer.querySelectorAll(".student-tab-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const targetFilter = btn.getAttribute("data-filter") || "ALL";
                currentTabFilter = targetFilter;
                if (statusFilter) statusFilter.value = targetFilter;
                syncTabButtons(targetFilter);
                filterAndRender();
            });
        });
    }

    function syncTabButtons(filter) {
        if (!filterTabsContainer) return;
        filterTabsContainer.querySelectorAll(".student-tab-btn").forEach(b => {
            const f = b.getAttribute("data-filter") || "ALL";
            b.classList.toggle("active", f.toUpperCase() === filter.toUpperCase());
        });
    }

    function getStudentId() {
        const studentUser = localStorage.getItem("studentUser") || localStorage.getItem("user");
        if (studentUser) {
            try {
                const parsed = JSON.parse(studentUser);
                if (parsed.id || parsed.userId) return parsed.id || parsed.userId;
            } catch (e) {}
        }
        return localStorage.getItem("studentId") || localStorage.getItem("userId") || null;
    }

    async function loadAvailableTests() {

        const token = localStorage.getItem("studentToken") || localStorage.getItem("token");
        if (!token) {
            window.location.href = "/student-login.html";
            return;
        }

        const studentId = getStudentId();

        try {
            // Fetch available tests and student's completed tests in parallel
            const [testsRes, attemptsRes, resultsRes] = await Promise.all([
                fetch("/api/student/tests", {
                    headers: { "Accept": "application/json", "Authorization": "Bearer " + token }
                }),
                fetch("/api/student/tests/my-attempts", {
                    headers: { "Accept": "application/json", "Authorization": "Bearer " + token }
                }),
                fetch("/api/student/results/my-results", {
                    headers: { "Accept": "application/json", "Authorization": "Bearer " + token }
                })
            ]);

            if (!testsRes.ok) throw new Error("Failed to load assessments from server.");

            const testsData = await testsRes.json();
            allTests = Array.isArray(testsData) ? testsData : (testsData && Array.isArray(testsData.content) ? testsData.content : (testsData ? [testsData] : []));
            completedTestIds.clear();

            if (attemptsRes.ok) {
                const ids = await attemptsRes.json();
                if (Array.isArray(ids)) ids.forEach(id => completedTestIds.add(Number(id)));
            }

            if (resultsRes.ok) {
                const results = await resultsRes.json();
                if (Array.isArray(results)) {
                    results.forEach(r => {
                        if (r.testId) completedTestIds.add(Number(r.testId));
                    });
                }
            }

            filterAndRender();
        } catch (error) {
            console.error("Load tests error:", error);
            if (container) {
                container.innerHTML = `
                    <div class="empty-state" style="grid-column: 1 / -1;">
                        <i class="bi bi-exclamation-triangle" style="color: var(--student-danger);"></i>
                        <h3>Unable to load assessments</h3>
                        <p>${escapeHtml(error.message)}</p>
                        <button type="button" onclick="location.reload()" class="btn btn-secondary">
                            <i class="bi bi-arrow-clockwise"></i> Try Again
                        </button>
                    </div>
                `;
            }
        }
    }

    function isTestActive(test) {
        if (!test) return false;
        const val = test.active;
        if (typeof val === "boolean") return val;
        if (typeof val === "number") return val === 1;
        if (typeof val === "string") {
            const norm = val.trim().toLowerCase();
            return norm === "true" || norm === "1" || norm === "yes" || norm === "y";
        }
        return false;
    }

    function filterAndRender() {
        if (!container) return;

        const query = (searchInput?.value || "").trim().toLowerCase();
        const statusVal = (statusFilter?.value || "ALL").toUpperCase();

        const filtered = allTests.filter(t => {
            const matchesQuery = !query ||
                (t.testName || "").toLowerCase().includes(query) ||
                (t.description || "").toLowerCase().includes(query);

            const isActive = isTestActive(t);
            const isCompleted = completedTestIds.has(Number(t.id));

            let matchesStatus = true;
            if (statusVal === "AVAILABLE") matchesStatus = isActive && !isCompleted;
            else if (statusVal === "ACTIVE") matchesStatus = isActive;
            else if (statusVal === "INACTIVE") matchesStatus = !isActive;
            else if (statusVal === "COMPLETED") matchesStatus = isCompleted;

            return matchesQuery && matchesStatus;
        });

        if (totalCountEl) totalCountEl.textContent = filtered.length;
        container.innerHTML = "";

        if (filtered.length === 0) {
            if (emptyState) emptyState.hidden = false;
            return;
        }

        if (emptyState) emptyState.hidden = true;

        const sorted = [...filtered].sort((a, b) => {
            const rank = (t) => {
                const active = isTestActive(t);
                const completed = completedTestIds.has(Number(t.id));
                if (active && !completed) return 0;
                if (active && completed) return 1;
                return 2;
            };
            return rank(a) - rank(b);
        });

        sorted.forEach(test => {
            const isActive = isTestActive(test);
            const isCompleted = completedTestIds.has(Number(test.id));
            const card = document.createElement("div");
            card.className = "student-card";
            if (!isActive) {
                card.style.opacity = "0.85";
                card.style.background = "#fafbfc";
            }

            let headerIconClass = "bi-file-earmark-text";
            let headerIconStyle = "";
            let badgeHtml = "";
            let actionBtnHtml = "";

            if (isCompleted && !isActive) {
                headerIconClass = "bi-file-earmark-lock";
                headerIconStyle = "background: #f1f5f9; color: #64748b;";
                badgeHtml = `
                    <div style="display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
                        <span class="badge" style="background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;">
                            <i class="bi bi-check2-circle"></i> Completed
                        </span>
                        <span class="badge badge-danger">
                            <i class="bi bi-slash-circle"></i> Inactive
                        </span>
                    </div>
                `;
                actionBtnHtml = `
                    <div style="display: flex; gap: 8px; width: 100%;">
                        <a href="student-results.html" class="btn btn-secondary" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px; padding: 8px 10px;">
                            <i class="bi bi-eye"></i> View Result
                        </a>
                        <button type="button" class="btn btn-secondary" disabled title="This assessment is currently inactive" style="flex: 1; opacity: 0.65; cursor: not-allowed; border-color: #e2e8f0; font-size: 13px; padding: 8px 10px;">
                            <i class="bi bi-lock-fill"></i> Inactive
                        </button>
                    </div>
                `;
            } else if (isCompleted) {
                headerIconClass = "bi-file-earmark-check";
                headerIconStyle = "background: #ecfdf5; color: #059669;";
                badgeHtml = `
                    <div style="display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
                        <span class="badge" style="background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;">
                            <i class="bi bi-check2-circle"></i> Completed
                        </span>
                        <span class="badge badge-active">
                            <i class="bi bi-play-circle"></i> Active
                        </span>
                    </div>
                `;
                actionBtnHtml = `
                    <div style="display: flex; gap: 8px; width: 100%;">
                        <a href="student-results.html" class="btn btn-secondary" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px; padding: 8px 10px;">
                            <i class="bi bi-eye"></i> View Result
                        </a>
                        <button type="button" class="btn btn-primary start-test-btn" data-id="${test.id}" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px; padding: 8px 10px;">
                            <i class="bi bi-arrow-repeat"></i> Retake
                        </button>
                    </div>
                `;
            } else if (!isActive) {
                headerIconClass = "bi-file-earmark-lock";
                headerIconStyle = "background: #f1f5f9; color: #94a3b8;";
                badgeHtml = `
                    <span class="badge badge-danger">
                        <i class="bi bi-slash-circle"></i> Inactive
                    </span>
                `;
                actionBtnHtml = `
                    <button type="button" class="btn btn-secondary" disabled title="This assessment is currently inactive" style="width: 100%; opacity: 0.65; cursor: not-allowed; border-color: #e2e8f0;">
                        <i class="bi bi-lock-fill"></i> Assessment Inactive
                    </button>
                `;
            } else {
                badgeHtml = `
                    <span class="badge badge-active">
                        <i class="bi bi-play-circle"></i> Available
                    </span>
                `;
                actionBtnHtml = `
                    <button type="button" class="btn btn-primary start-test-btn" data-id="${test.id}" style="width: 100%;">
                        <i class="bi bi-play-circle-fill"></i> Start Assessment
                    </button>
                `;
            }

            card.innerHTML = `
                <div>
                    <div class="student-card-header">
                        <div class="student-card-icon" style="${headerIconStyle}">
                            <i class="bi ${headerIconClass}"></i>
                        </div>
                        ${badgeHtml}
                    </div>

                    <h3 class="student-card-title">${escapeHtml(test.testName || "Career Aptitude Assessment")}</h3>
                    <p class="student-card-desc">${escapeHtml(test.description || "Comprehensive career evaluation and aptitude assessment.")}</p>
                </div>

                <div>
                    <div class="student-card-meta">
                        <span><i class="bi bi-question-circle"></i> ${test.questionCount ?? 0} Questions</span>
                        <span><i class="bi bi-clock"></i> ${test.timeLimitMinutes ?? 15} Mins</span>
                    </div>

                    ${actionBtnHtml}
                </div>
            `;

            container.appendChild(card);
        });

        // Attach event listener only to active, non-completed test start buttons
        container.querySelectorAll(".start-test-btn").forEach(btn => {
            btn.addEventListener("click", function () {
                const id = this.getAttribute("data-id");
                startTest(id);
            });
        });
    }

    async function startTest(testId) {
        const targetTest = allTests.find(t => Number(t.id) === Number(testId));
        if (targetTest && !isTestActive(targetTest)) {
            if (window.AppToast) {
                window.AppToast.warning("This assessment is currently inactive and cannot be started.");
            }
            return;
        }

        const token = localStorage.getItem("studentToken") || localStorage.getItem("token");
        const studentId = getStudentId();

        if (!token) {
            window.location.href = "/student-login.html";
            return;
        }

        try {
            const canUrl = studentId
                ? `/api/student/tests/${encodeURIComponent(testId)}/can-attempt?studentId=${encodeURIComponent(studentId)}`
                : `/api/student/tests/${encodeURIComponent(testId)}/can-attempt`;

            const canRes = await fetch(canUrl, {
                headers: { "Accept": "application/json", "Authorization": "Bearer " + token }
            });

            if (canRes.ok) {
                const canAttempt = await canRes.json();
                if (!canAttempt) {
                    if (targetTest) {
                        targetTest.active = false;
                        filterAndRender();
                    }
                    if (window.AppToast) {
                        window.AppToast.warning("This assessment is currently inactive and cannot be started.");
                    }
                    return;
                }
            }

            try {
                const docEl = document.documentElement;
                if (docEl.requestFullscreen) {
                    docEl.requestFullscreen().catch(() => {});
                } else if (docEl.webkitRequestFullscreen) {
                    docEl.webkitRequestFullscreen().catch(() => {});
                }
            } catch (fsErr) {}

            window.location.href = `student-test.html?testId=${testId}`;

        } catch (e) {
            console.warn("Could not verify test eligibility:", e);
            if (window.AppToast) {
                window.AppToast.error("Unable to verify assessment availability. Please try again.");
            }
        }
    }

    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str ?? "";
        return div.innerHTML;
    }
});
