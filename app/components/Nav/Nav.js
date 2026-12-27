function Nav(logoPartA, logoPartB) {
    const nav = document.getElementById("nav")

    nav.innerHTML = `
        <a href="./index.html"
            <div class="logo">
                <span class="logoPartA">${logoPartA}</span>
                <span class="logoPartB">${logoPartB}</span>
            </div>
        </a>
    `
}