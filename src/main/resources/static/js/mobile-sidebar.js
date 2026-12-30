document.addEventListener("DOMContentLoaded", () => {
    "use strict";
    const sidebar = document.getElementById("sidebar");
    const menuBtn = document.getElementById("menuBtn");
    const overlay = document.getElementById("sidebarOverlay");
    if (!sidebar || !menuBtn) return;

    const closeSidebar = () => {
        sidebar.classList.remove("open");
        if (overlay) overlay.classList.remove("active");
    };

    menuBtn.addEventListener("click", (event) => {
        event.preventDefault();
        sidebar.classList.toggle("open");
        if (overlay) overlay.classList.toggle("active");
    });

    if (overlay) overlay.addEventListener("click", closeSidebar);
    sidebar.querySelectorAll("a:not(.logout)").forEach((link) => link.addEventListener("click", closeSidebar));
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeSidebar();
    });
});
