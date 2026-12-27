window.openLightbox = function (images, startIndex = 0, variant = "") {
    if (!Array.isArray(images) || images.length === 0) {
        return;
    }

    let currentIndex = Math.min(Math.max(startIndex, 0), images.length - 1);
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const lightbox = document.createElement("div");
    lightbox.classList.add("lightbox");
    if (variant === "cum") {
        lightbox.classList.add("cum-lightbox");
    }
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.setAttribute("aria-label", "Podgląd zdjęć");

    const image = document.createElement("img");
    image.classList.add("lightbox-image");
    if (variant === "cum") {
        image.classList.add("image");
    }
    lightbox.appendChild(image);

    const closeButton = document.createElement("button");
    closeButton.classList.add("lightbox-button", "lightbox-close");
    closeButton.type = "button";
    closeButton.textContent = variant === "cum" ? "❌" : "×";
    if (variant === "cum") {
        closeButton.classList.add("button");
    }
    closeButton.setAttribute("aria-label", "Zamknij podgląd");
    lightbox.appendChild(closeButton);

    const updateImage = () => {
        image.src = images[currentIndex].src;
        image.alt = images[currentIndex].alt || "";
    };

    const close = () => {
        document.removeEventListener("keydown", handleKeydown);
        document.body.style.overflow = previousOverflow;
        lightbox.remove();
        if (previousFocus && typeof previousFocus.focus === "function") {
            previousFocus.focus();
        }
    };

    const showPrevious = () => {
        currentIndex = (currentIndex - 1 + images.length) % images.length;
        updateImage();
    };

    const showNext = () => {
        currentIndex = (currentIndex + 1) % images.length;
        updateImage();
    };

    if (images.length > 1) {
        const previousButton = document.createElement("button");
        previousButton.classList.add("lightbox-button", "lightbox-previous");
        previousButton.type = "button";
        previousButton.textContent = "←";
        previousButton.setAttribute("aria-label", "Poprzednie zdjęcie");
        previousButton.addEventListener("click", showPrevious);
        lightbox.appendChild(previousButton);

        const nextButton = document.createElement("button");
        nextButton.classList.add("lightbox-button", "lightbox-next");
        nextButton.type = "button";
        nextButton.textContent = "→";
        nextButton.setAttribute("aria-label", "Następne zdjęcie");
        nextButton.addEventListener("click", showNext);
        lightbox.appendChild(nextButton);
    }

    function handleKeydown(event) {
        if (event.key === "Escape") {
            close();
        } else if (images.length > 1 && event.key === "ArrowLeft") {
            showPrevious();
        } else if (images.length > 1 && event.key === "ArrowRight") {
            showNext();
        }
    }

    closeButton.addEventListener("click", close);
    lightbox.addEventListener("click", event => {
        if (event.target === lightbox) {
            close();
        }
    });

    updateImage();
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeydown);
    document.body.appendChild(lightbox);
    closeButton.focus();
};
