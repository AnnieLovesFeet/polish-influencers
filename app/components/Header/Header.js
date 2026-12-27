function Header(title, subtitle, height, background, source) {
    const header = document.getElementById("header");

    header.style.height = height;
    header.style.backgroundImage = `url("${background}")`;

    header.innerHTML = `
        <div class="overlay">
            <div class="thing"></div>
            <h1 class="title">${title}</h1>
            <span class="subtitle">${subtitle}</span>
    
            <span class="source">Źródło: ${source}</span>
        </div>    
    `
}