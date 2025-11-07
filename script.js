AOS.init({ once: true });
// ======= CONFIG =======
const GOOGLE_SCRIPT_URL = "YOUR_SCRIPT_URL";
const SCHOOL_IP = "YOUR_PUBLIC_IP"; // set your college Wi-Fi public IPv4 here
// ======================

// DOM
const studentIdSelect = document.getElementById("studentId");
const markAttendanceBtn = document.getElementById("markAttendance");
const statusDiv = document.getElementById("status");
const loadingDiv = document.getElementById("loading");
const userIPSpan = document.getElementById("userIP");
const schoolIPText = document.getElementById("schoolIPText");
const modeToggle = document.getElementById("modeToggle");

schoolIPText.textContent = SCHOOL_IP;

// Populate IDs
(function populateStudentIds() {
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= 50; i++) {
        const opt = document.createElement("option");
        opt.value = i;
        opt.textContent = `Student ${i}`;
        frag.appendChild(opt);
    }
    studentIdSelect.appendChild(frag);
})();

// Dark mode (pref + toggle)
(function setupTheme() {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const saved = localStorage.getItem("theme");
    const dark = saved ? saved === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", dark);
    modeToggle.textContent = dark ? "☀️ Light" : "🌙 Dark";

    modeToggle.addEventListener("click", () => {
        const willDark = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", willDark);
        localStorage.setItem("theme", willDark ? "dark" : "light");
        modeToggle.textContent = willDark ? "☀️ Light" : "🌙 Dark";
    });
})();

// Get PUBLIC IPv4 (force v4 so it matches SCHOOL_IP)
async function getUserIP() {
    try {
        const resp = await fetch("https://api4.ipify.org?format=json", { cache: "no-store" });
        if (!resp.ok) throw new Error("IP API failed");
        const data = await resp.json();
        return data.ip;
    } catch (err) {
        console.error("Error fetching IP:", err);
        return "unknown";
    }
}

async function updateIPDisplay() {
    const ip = await getUserIP();
    userIPSpan.textContent = ip;
    return ip;
}

function isOnSchoolWiFi(userIP) {
    return userIP === SCHOOL_IP;
}

function showStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status ${type}`;
    statusDiv.style.display = "block";
}

async function markAttendance() {
    const studentId = studentIdSelect.value;
    const userIP = await getUserIP();

    if (!studentId) {
        showStatus("Please select your Student ID.", "error");
        return;
    }
    if (userIP === "unknown") {
        showStatus("Could not detect your public IP. Check your internet and try again.", "error");
        return;
    }
    if (!isOnSchoolWiFi(userIP)) {
        showStatus("❌ Attendance failed! You must be connected to school Wi-Fi.", "error");
        return;
    }

    loadingDiv.style.display = "flex";
    markAttendanceBtn.disabled = true;
    statusDiv.style.display = "none";

    try {
        // Use text/plain to minimize CORS preflight; Apps Script should parse JSON string from request body
        const response = await fetch(GOOGLE_SCRIPT_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                studentId,
                ipAddress: userIP,
                timestamp: new Date().toISOString()
            })
        });

        // If your Apps Script returns JSON: { success: true/false, error?: string }
        const result = await response.json().catch(() => ({}));

        if (response.ok && result && result.success) {
            showStatus("✅ Attendance marked successfully!", "success");
        } else if (response.ok && !result.success) {
            showStatus("❌ Error marking attendance: " + (result.error || "Unknown error from server"), "error");
        } else {
            showStatus("❌ Server error (" + response.status + "). Please try again.", "error");
        }
    } catch (err) {
        console.error(err);
        showStatus("❌ Network error. Please try again.", "error");
    } finally {
        loadingDiv.style.display = "none";
        markAttendanceBtn.disabled = false;
    }
}

// Events
studentIdSelect.addEventListener("change", () => {
    markAttendanceBtn.disabled = !studentIdSelect.value;
});
document.getElementById("markAttendance").addEventListener("click", markAttendance);

// Init
document.addEventListener("DOMContentLoaded", () => {
    updateIPDisplay();
    // small entrance ripple for the button
    setTimeout(() => markAttendanceBtn.setAttribute("data-animated", "true"), 400);
});
