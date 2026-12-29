// Remember whether the customer has already visited EasyShop
const introKey = "easyshop-intro-seen-v1";

function isFirstVisit() {
    try {
        if (localStorage.getItem(introKey)) {
            return false;
        }

        localStorage.setItem(introKey, "true");
        return true;

    } catch (error) {
        return false;
    }
}

// Respect customers who prefer reduced motion
const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

if (!reducedMotion && isFirstVisit()) {
    document.documentElement.classList.add("show-brand-intro");

    document.addEventListener("DOMContentLoaded", playBrandIntro);
}

// Create smooth transitions between each stage of the animation
function smoothAnimation(value) {
    value = Math.max(0, Math.min(1, value));

    return value * value * (3 - 2 * value);
}

function playBrandIntro() {

    const canvas = document.getElementById("brand-intro");

    let finished = false;

    // Remove the introduction once the animation is complete
    function finishIntro() {
        finished = true;

        document.documentElement.classList.remove("show-brand-intro");
    }

    if (!canvas) {
        finishIntro();
        return;
    }

    const context = canvas.getContext("2d");

    if (!context) {
        finishIntro();
        return;
    }

    const logo = new Image();

    logo.onerror = finishIntro;

    logo.onload = function () {

        if (finished) {
            return;
        }

        const width = window.innerWidth;
        const height = window.innerHeight;

        canvas.width = width;
        canvas.height = height;

        canvas.style.background = "transparent";

        // Determine the size of the complete EasyShop logo
        const initialWidth = Math.min(width * 0.75, 850);

        const initialHeight =
            initialWidth * (logo.height / logo.width);

        // Divide the logo into sections to reveal each letter
        const letterPositions = [
            0, 610, 865, 1010, 1140,
            1290, 1510, 1690, 1880, 2172
        ];

        const startTime = performance.now();

        function animate(currentTime) {

            if (finished) {
                return;
            }

            const elapsed = currentTime - startTime;

            if (elapsed >= 3200) {
                finishIntro();
                return;
            }

            // Create the ivory background
            context.clearRect(0, 0, width, height);

            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;

            context.fillStyle = "#F8F3ED";
            context.fillRect(0, 0, width, height);

            // Expand the complete logo after it has been revealed
            const zoomProgress = smoothAnimation(
                (elapsed - 1750) / 1450
            );

            const scale = Math.pow(40, zoomProgress);

            const logoWidth = initialWidth * scale;
            const logoHeight = initialHeight * scale;

            const x = (width - logoWidth) / 2;
            const y = (height - logoHeight) / 2;

            // Reveal the letters across the screen from left to right
            const letterProgress = Math.min(
                (elapsed / 1500) * 9,
                9
            );

            const currentLetter = Math.min(
                Math.floor(letterProgress),
                8
            );

            const sectionProgress = smoothAnimation(
                letterProgress - currentLetter
            );

            const start = letterPositions[currentLetter];
            const end = letterPositions[currentLetter + 1];

            const visibleWidth =
                ((start + (end - start) * sectionProgress) / 2172)
                * logoWidth;

            // Fade out the logo as it becomes an opening
            context.globalAlpha = 1 - smoothAnimation(
                (elapsed - 1750) / 350
            );

            context.save();

            context.beginPath();

            context.rect(
                x,
                y,
                visibleWidth,
                logoHeight
            );

            context.clip();

            // Display the original EasyShop logo horizontally
            context.drawImage(
                logo,
                x,
                y,
                logoWidth,
                logoHeight
            );

            context.restore();

            // Reveal the storefront through the expanding letters
            context.globalCompositeOperation = "destination-out";

            context.globalAlpha = smoothAnimation(
                (elapsed - 1750) / 350
            );

            context.drawImage(
                logo,
                x,
                y,
                logoWidth,
                logoHeight
            );

            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;

            // Reveal the entire storefront
            canvas.style.opacity = 1 - smoothAnimation(
                (elapsed - 2650) / 550
            );

            requestAnimationFrame(animate);
        }

        requestAnimationFrame(animate);
    };

    // Load the complete EasyShop logo
    logo.src = "images/easyshop-brand-logo.png";

    // Allow customers to skip the introduction
    canvas.addEventListener("click", finishIntro);

    setTimeout(finishIntro, 6000);
}