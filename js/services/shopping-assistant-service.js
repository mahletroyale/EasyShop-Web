let shoppingAssistant;

class ShoppingAssistantService {

    busy = false;
    currentToken = "";
    requestVersion = 0;

    async initialize()
    {
        try
        {
            const response = await axios.get(
                "templates/assistant.html"
            );

            document.getElementById("assistant-widget")
                .innerHTML = response.data;
        }
        catch (error)
        {
            console.error("Unable to load shopping assistant.");
        }
    }

    open()
    {
        if (!userService.isLoggedIn())
        {
            showLoginForm();
            return;
        }

        const token = userService.getCurrentUser().token;

        if (token !== this.currentToken)
        {
            this.reset();
            this.currentToken = token;
        }

        document.getElementById("assistant-panel").hidden = false;

        document.getElementById("assistant-launcher")
            .setAttribute("aria-expanded", "true");
    }

    close()
    {
        document.getElementById("assistant-panel").hidden = true;

        document.getElementById("assistant-launcher")
            .setAttribute("aria-expanded", "false");
    }

    // Display messages safely inside the assistant
    addMessage(text, type)
    {
        const messages = document.getElementById(
            "assistant-messages"
        );

        const message = document.createElement("div");

        message.className = `assistant-message ${type}`;
        message.textContent = text;

        messages.appendChild(message);

        messages.scrollTop = messages.scrollHeight;

        return message;
    }

    async ask(event)
    {
        event.preventDefault();

        if (this.busy) return;

        if (!userService.isLoggedIn())
        {
            this.reset();
            showLoginForm();
            return;
        }

        const token = userService.getCurrentUser().token;

        const input = document.getElementById(
            "assistant-question"
        );

        const button = document.getElementById(
            "assistant-send"
        );

        const question = input.value.trim();

        if (!question || question.length > 500) return;

        const version = ++this.requestVersion;

        this.addMessage(question, "customer-message");

        input.value = "";

        this.busy = true;
        button.disabled = true;

        const loading = this.addMessage(
            "Looking through our catalog...",
            "loading-message"
        );

        try
        {
            const response = await axios.post(
                `${config.baseUrl}/assistant/ask`,
                { question },
                { timeout: 120000 }
            );

            if (version !== this.requestVersion ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            loading.remove();

            const answer = response.data.answer;

            this.addMessage(
                typeof answer === "string" && answer.trim()
                    ? answer
                    : "I couldn't find an answer. Try another question.",
                "ai-message"
            );
        }
        catch (error)
        {
            if (version !== this.requestVersion ||
                token !== userService.getCurrentUser().token)
            {
                return;
            }

            loading.remove();

            this.addMessage(
                "I'm unable to answer right now. Please try again shortly.",
                "ai-message"
            );
        }
        finally
        {
            if (version === this.requestVersion &&
                token === userService.getCurrentUser().token)
            {
                this.busy = false;
                button.disabled = false;
            }
        }
    }

    // Clear the conversation when the customer signs out
    reset()
    {
        this.requestVersion++;
        this.currentToken = "";
        this.busy = false;

        const messages = document.getElementById(
            "assistant-messages"
        );

        const input = document.getElementById(
            "assistant-question"
        );

        const button = document.getElementById(
            "assistant-send"
        );

        if (messages && input && button)
        {
            messages.innerHTML = "";

            this.addMessage(
                "Hi! How can I help you find the right product today?",
                "ai-message"
            );

            input.value = "";
            button.disabled = false;

            this.close();
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    shoppingAssistant = new ShoppingAssistantService();
    shoppingAssistant.initialize();
});