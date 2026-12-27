const CUMIMAGES = [
    "./asstes/images/cum-0001.jpg"
];

function renderImage() {
    const randomIndex = Math.floor(Math.random() * CUMIMAGES.length);
    window.openLightbox([{ src: CUMIMAGES[randomIndex], alt: "" }], 0, "cum");
}

function Cum() {
    const cum = document.getElementById("cum");

    cum.innerHTML = `
        <span class="title">CUM</span>
    `;

    cum.addEventListener("click", renderImage);
}