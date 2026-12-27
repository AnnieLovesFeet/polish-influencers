function Footer(logoPartA, logoPartB, author) {
    const footer = document.getElementById("footer")

    footer.innerHTML = `
        <div class="logo">
            <span class="logoPartA">${logoPartA}</span>
            <span class="logoPartB">${logoPartB}</span>
        </div>

        <span class="author">Zaprojektowane i stworzone przez <strong>@${author}</strong></span>
    `
}