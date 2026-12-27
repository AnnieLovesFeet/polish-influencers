const STORAGE_KEY = "polish-influencers-admin-data";

let influencers = [];
let editingNickname = null;
const pendingFiles = {
    pictures: [],
    ai: [],
    videos: []
};

const table = document.getElementById("influencer-table");
const count = document.getElementById("influencer-count");
const search = document.getElementById("influencer-search");
const dialog = document.getElementById("influencer-dialog");
const form = document.getElementById("influencer-form");
const dialogTitle = document.getElementById("dialog-title");

async function loadInfluencers() {
    try {
        const response = await fetch("../database/influencers.json");
        if (!response.ok) {
            throw new Error("Nie udało się pobrać danych influencerów");
        }
        const data = await response.json();
        influencers = data.influencers;
    } catch (error) {
        const saved = localStorage.getItem(STORAGE_KEY);
        influencers = saved ? JSON.parse(saved) : [];
    }

    renderInfluencers();
    renderDashboard();
}

function renderDashboard() {
    const pictures = influencers.reduce(
        (total, influencer) => total + (Array.isArray(influencer.pictures) ? influencer.pictures.length : 0),
        0
    );
    const aiPictures = influencers.reduce(
        (total, influencer) => total + (Array.isArray(influencer.ai) ? influencer.ai.length : 0),
        0
    );
    const videos = influencers.reduce(
        (total, influencer) => total + (Array.isArray(influencer.videos) ? influencer.videos.length : 0),
        0
    );

    document.getElementById("dashboard-influencer-count").textContent = influencers.length;
    document.getElementById("dashboard-picture-count").textContent = pictures;
    document.getElementById("dashboard-ai-count").textContent = aiPictures;
    document.getElementById("dashboard-video-count").textContent = videos;
}

async function saveInfluencers() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(influencers));

    const response = await fetch("/api/influencers", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ influencers })
    });

    if (!response.ok) {
        throw new Error("Nie udało się zapisać danych influencerów.");
    }
}

function resolveImagePath(path) {
    if (!path) {
        return "../database/data/profile.jpg";
    }

    if (path.startsWith("../")) {
        return path;
    }

    if (path.startsWith("./data/")) {
        return `../database/${path.slice(2)}`;
    }

    return path.startsWith("./") ? `../database/${path.slice(2)}` : path;
}

function resetDropzones() {
    document.querySelectorAll(".dropzone").forEach(dropzone => {
        dropzone.querySelector("input").value = "";
        dropzone.querySelector(".dropzone-preview").innerHTML = "";
    });
}

function setPendingFiles(type, files) {
    const validFiles = Array.from(files).filter(file => type === "videos"
        ? file.type.startsWith("video/")
        : file.type.startsWith("image/")
    );

    pendingFiles[type] = validFiles;

    const preview = document.querySelector(`.dropzone[data-type="${type}"] .dropzone-preview`);
    preview.innerHTML = "";

    validFiles.forEach(file => {
        const previewElement = document.createElement(type === "videos" ? "video" : "img");
        previewElement.src = URL.createObjectURL(file);
        if (type === "videos") {
            previewElement.muted = true;
            previewElement.controls = true;
        } else {
            previewElement.alt = file.name;
        }
        preview.appendChild(previewElement);
    });
}

async function uploadPendingFiles(nickname) {
    for (const type of ["pictures", "ai", "videos"]) {
        if (!pendingFiles[type].length) {
            continue;
        }

        const formData = new FormData();
        formData.append("nickname", nickname);
        formData.append("type", type);
        pendingFiles[type].forEach(file => formData.append("files", file));

        const response = await fetch("/api/influencers/upload", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || "Nie udało się przesłać plików");
        }
    }
}

function renderInfluencers() {
    const query = search.value.trim().toLowerCase();
    const filtered = influencers.filter(influencer =>
        influencer.name.toLowerCase().includes(query)
        || influencer.nickname.toLowerCase().includes(query)
    );

    table.innerHTML = "";
    count.textContent = `${filtered.length} influencer${filtered.length === 1 ? "ka" : "ek"}`;

    filtered.forEach(influencer => {
        const row = document.createElement("tr");
        const tags = Array.isArray(influencer.tags) ? influencer.tags : [];

        row.innerHTML = `
            <td>
                <div class="person">
                    <img class="avatar" src="${resolveImagePath(influencer.previews?.profile || influencer.profile)}" alt="${influencer.name}">
                    <strong>${influencer.name}</strong>
                </div>
            </td>
            <td>@${influencer.nickname}</td>
            <td>
                <div class="tag-list">
                    ${tags.map(tag => `<span class="tag">${tag}</span>`).join("")}
                </div>
            </td>
            <td>
                <a class="profile-link" href="../app/influencer.html?nickname=${encodeURIComponent(influencer.nickname)}" target="_blank">
                    Zobacz profil
                </a>
            </td>
            <td>
                <div class="actions">
                    <button class="action-button edit" type="button" data-nickname="${influencer.nickname}">
                        Edytuj
                    </button>
                    <button class="action-button delete" type="button" data-nickname="${influencer.nickname}">
                        Usuń
                    </button>
                </div>
            </td>
        `;

        table.appendChild(row);
    });

    renderDashboard();
}

function openDialog(influencer = null) {
    editingNickname = influencer?.nickname ?? null;
    pendingFiles.pictures = [];
    pendingFiles.ai = [];
    pendingFiles.videos = [];
    resetDropzones();
    form.elements.nickname.setCustomValidity("");
    dialogTitle.textContent = influencer ? "Edytuj influencerkę" : "Dodaj influencerkę";
    form.elements.name.value = influencer?.name ?? "";
    form.elements.nickname.value = influencer?.nickname ?? "";
    form.elements.description.value = influencer?.description ?? "";
    form.elements.profile.value = influencer?.profile ?? "";
    form.elements.banner.value = influencer?.banner ?? "";
    form.elements.tags.value = Array.isArray(influencer?.tags) ? influencer.tags.join(", ") : "";
    dialog.showModal();
}

document.getElementById("add-influencer").addEventListener("click", () => openDialog());
document.getElementById("close-dialog").addEventListener("click", () => dialog.close());
document.getElementById("cancel-dialog").addEventListener("click", () => dialog.close());
search.addEventListener("input", renderInfluencers);

document.getElementById("sync-images").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Skanuję…";

    try {
        const response = await fetch("/api/influencers/sync-images", { method: "POST" });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Nie udało się zeskanować folderów");
        }

        influencers = result.influencers;
        renderInfluencers();
        alert(
            `Zsynchronizowano: ${result.added.profile} zdjęć profilowych, `
            + `${result.added.banner} banerów, ${result.added.pictures} zdjęć `
            + `${result.added.ai} zdjęć AI i ${result.added.videos} filmów.`
        );
    } catch (error) {
        alert(error.message);
    } finally {
        button.disabled = false;
        button.textContent = "Skanuj zdjęcia";
    }
});

function showView(viewName) {
    document.querySelectorAll("[data-view]").forEach(button => {
        button.classList.toggle("active", button.dataset.view === viewName);
    });

    document.querySelectorAll("[data-view-panel]").forEach(panel => {
        panel.classList.toggle("active", panel.dataset.viewPanel === viewName);
    });
}

document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => showView(button.dataset.view));
});

document.querySelectorAll("[data-open-view]").forEach(button => {
    button.addEventListener("click", () => showView(button.dataset.openView));
});

document.querySelectorAll(".dropzone").forEach(dropzone => {
    const type = dropzone.dataset.type;
    const input = dropzone.querySelector("input");

    ["dragenter", "dragover"].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            dropzone.classList.add("dragging");
        });
    });

    ["dragleave", "drop"].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            dropzone.classList.remove("dragging");
        });
    });

    dropzone.addEventListener("drop", event => {
        setPendingFiles(type, event.dataTransfer.files);
    });

    input.addEventListener("change", () => {
        setPendingFiles(type, input.files);
    });
});

table.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) {
        return;
    }

    const nickname = button.dataset.nickname;
    const influencer = influencers.find(item => item.nickname === nickname);

    if (button.classList.contains("edit")) {
        openDialog(influencer);
    }

    if (button.classList.contains("delete") && confirm(`Usunąć influencerkę ${influencer.name}?`)) {
        influencers = influencers.filter(item => item.nickname !== nickname);
        await saveInfluencers();
        renderInfluencers();
    }
});

form.addEventListener("submit", async event => {
    event.preventDefault();

    const formData = new FormData(form);
    const existing = editingNickname
        ? influencers.find(item => item.nickname === editingNickname)
        : null;

    const influencer = {
        name: formData.get("name").trim(),
        nickname: formData.get("nickname").trim(),
        description: formData.get("description").trim(),
        profile: formData.get("profile").trim() || "./data/profile.jpg",
        banner: formData.get("banner").trim() || "./data/banner.jpg",
        tags: formData.get("tags")
            .split(",")
            .map(tag => tag.trim())
            .filter(Boolean),
        pictures: existing?.pictures ? [...existing.pictures] : [],
        ai: existing?.ai ? [...existing.ai] : [],
        videos: existing?.videos ? [...existing.videos] : [],
        previews: existing?.previews ? { ...existing.previews } : {}
    };

    if (editingNickname) {
        const duplicate = influencers.some(item =>
            item.nickname === influencer.nickname && item.nickname !== editingNickname
        );
        if (duplicate) {
            form.elements.nickname.setCustomValidity("Taki nickname już istnieje");
            form.elements.nickname.reportValidity();
            return;
        }

        const index = influencers.findIndex(item => item.nickname === editingNickname);
        if (index !== -1) {
            influencers[index] = influencer;
        }
    } else {
        const duplicate = influencers.some(item => item.nickname === influencer.nickname);
        if (duplicate) {
            form.elements.nickname.setCustomValidity("Taki nickname już istnieje");
            form.elements.nickname.reportValidity();
            return;
        }

        form.elements.nickname.setCustomValidity("");
        influencers.push(influencer);
    }

    form.elements.nickname.setCustomValidity("");
    try {
        await saveInfluencers();
        await uploadPendingFiles(influencer.nickname);

        if (pendingFiles.pictures.length || pendingFiles.ai.length || pendingFiles.videos.length) {
            const response = await fetch("/api/influencers");
            const database = await response.json();
            influencers = database.influencers;
        }

        pendingFiles.pictures = [];
        pendingFiles.ai = [];
        resetDropzones();
        dialog.close();
        renderInfluencers();
    } catch (error) {
        alert(error.message);
    }
});

loadInfluencers();
