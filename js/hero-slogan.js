document.addEventListener("DOMContentLoaded", () => {

    const slogans = [
        "The art of everyday.",
        "Everyday, elevated.",
        "Style meets substance."
    ];

    const main = document.getElementById("main");

    let timer;
    let activeText = null;

    function startAnimation()
    {
        const text = document.getElementById("hero-slogan-text");

        if (text === activeText) return;

        clearTimeout(timer);

        activeText = text;

        if (!text) return;

        // Respect customers who prefer reduced motion
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        {
            return;
        }

        const pauseButton = document.getElementById("slogan-pause");

        let sloganIndex = 0;
        let letterIndex = 0;
        let deleting = false;
        let paused = false;

        text.textContent = "";
        text.classList.add("is-typing");

        function type()
        {
            if (!text.isConnected || paused) return;

            const slogan = slogans[sloganIndex];

            if (!deleting)
            {
                letterIndex++;

                text.textContent = slogan.substring(0, letterIndex);

                if (letterIndex === slogan.length)
                {
                    deleting = true;
                    timer = setTimeout(type, 2200);
                }
                else
                {
                    timer = setTimeout(type, 75);
                }
            }
            else
            {
                letterIndex--;

                text.textContent = slogan.substring(0, letterIndex);

                if (letterIndex === 0)
                {
                    deleting = false;

                    sloganIndex = (sloganIndex + 1) % slogans.length;

                    timer = setTimeout(type, 350);
                }
                else
                {
                    timer = setTimeout(type, 40);
                }
            }
        }

        pauseButton.hidden = false;

        pauseButton.onclick = () => {

            paused = !paused;

            clearTimeout(timer);

            pauseButton.textContent = paused
                ? "Resume animation"
                : "Pause animation";

            text.classList.toggle("is-typing", !paused);

            if (!paused) type();
        };

        type();
    }

    // Restart the animation when the storefront is opened
    const observer = new MutationObserver(startAnimation);

    observer.observe(main, { childList: true });

    startAnimation();
});