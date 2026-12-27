import getInfluencers from "../../scripts/Database/influencers.js";

async function Influencer() {
    const profile = document.getElementById("influencer-profile");
    const nickname = new URLSearchParams(window.location.search).get("nickname");
    const influencers = await getInfluencers();
    const influencer = influencers.find(item => item.nickname === nickname);

    if (!influencer) {
        profile.innerHTML = `
            <section class="influencer-not-found">
                <h1>Nie znaleziono influencerki</h1>
                <a href="./index.html">Wróć do strony głównej</a>
            </section>
        `;
        return;
    }

    document.title = `${influencer.name} | PolishInfluencers`;

    profile.innerHTML = `
        <section class="influencer-banner" style="background-image: url('${influencer.banner}')">
            <a class="back-link" href="./index.html#influencers">← Wróć</a>
        
            <img class="profile-avatar" src="${influencer.previews.profile || influencer.profile}" alt="${influencer.name}">
        </section>


        <section class="influencer-details">
            <h1 class="title">${influencer.name}</h1>
            <span class="profile-nickname">@${influencer.nickname}</span>
            <p class="profile-description">
                ${influencer.description || "Opis tej influencerki zostanie wkrótce uzupełniony."}
            </p>
            <div class="profile-tags"></div>
        </section>
    `;

    const tags = profile.querySelector(".profile-tags");
    if (Array.isArray(influencer.tags)) {
        influencer.tags.forEach(tag => {
            const tagElement = document.createElement("span");
            tagElement.classList.add("profile-tag");
            tagElement.textContent = tag;
            tags.appendChild(tagElement);
        });
    }

    profile.insertAdjacentHTML("beforeend", `
        ${renderGallery("Zdjęcia", influencer.pictures, influencer.previews.pictures)}
        ${renderGallery("Zdjęcia AI", influencer.ai, influencer.previews.ai)}
        ${renderVideoGallery(influencer.videos, influencer.previews.videos)}
    `);

    profile.querySelectorAll(".profile-gallery-grid").forEach(grid => {
        const links = Array.from(grid.querySelectorAll(".gallery-image"));
        const images = links.map(link => ({
            src: link.href,
            alt: link.querySelector("img").alt
        }));

        links.forEach((link, index) => {
            link.addEventListener("click", event => {
                event.preventDefault();
                window.openLightbox(images, index);
            });
        });
    });
}

function renderGallery(title, pictures = [], previews = []) {
    const items = pictures.map((picture, index) => `
        <a class="gallery-image" href="${picture}">
            <img src="${previews[index] || picture}" alt="${title} — zdjęcie ${index + 1}" loading="lazy" decoding="async">
        </a>
    `).join("");

    return `
        <section class="profile-gallery">
            <h2>${title}</h2>
            ${items
                ? `<div class="profile-gallery-grid">${items}</div>`
                : `<p class="profile-gallery-empty">Zdjęcia pojawią się tutaj wkrótce.</p>`}
        </section>
    `;
}

function renderVideoGallery(videos, previews = []) {
    if (!videos.length) {
        return "";
    }

    const items = videos.map((video, index) => `
        <video src="${video}" poster="${previews[index] || ""}" controls preload="none"></video>
    `).join("");

    return `
        <section class="profile-gallery">
            <h2>Filmy</h2>
            <div class="profile-gallery-grid">${items}</div>
        </section>
    `;
}

export default Influencer;
