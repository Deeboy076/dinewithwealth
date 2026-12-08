const RESTAURANT_WHATSAPP = "2348148183253";
const CART_STORAGE_KEY = "dwwCart";

document.addEventListener("DOMContentLoaded", () => {
    const menuToggle = document.querySelector(".menu-toggle");
    const mainNav = document.querySelector(".main-nav");

    if (menuToggle && mainNav) {
        function closeNavigation() {
            mainNav.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation");
            menuToggle.textContent = "☰";
        }

        menuToggle.addEventListener("click", () => {
            const isOpen = mainNav.classList.toggle("open");
            menuToggle.setAttribute("aria-expanded", String(isOpen));
            menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
            menuToggle.textContent = isOpen ? "×" : "☰";
        });

        mainNav.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", closeNavigation);
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") closeNavigation();
        });

        window.addEventListener("resize", () => {
            if (window.innerWidth > 880) closeNavigation();
        });
    }

    const filterButtons = document.querySelectorAll(".filter-btn[data-filter]");
    const menuCategories = document.querySelectorAll(".menu-category[data-category]");

    filterButtons.forEach(button => {
        button.addEventListener("click", () => {
            const filter = button.dataset.filter;

            filterButtons.forEach(filterButton => {
                const isActive = filterButton === button;
                filterButton.classList.toggle("active", isActive);
                filterButton.setAttribute("aria-pressed", String(isActive));
            });

            menuCategories.forEach(category => {
                category.hidden = filter !== "all" && category.dataset.category !== filter;
            });
        });
    });

    document.querySelectorAll("[data-menu-enquiry]").forEach(link => {
        const item = link.dataset.menuEnquiry;
        if (item) {
            link.href = `https://wa.me/${RESTAURANT_WHATSAPP}?text=${encodeURIComponent(`Hello DineWithWealth Kitchen, I'd like to ask about ${item}.`)}`;
            link.target = "_blank";
            link.rel = "noopener";
        }
    });

    const cartDrawer = document.getElementById("cartDrawer");
    const cartItems = document.querySelector("[data-cart-items]");
    const checkoutForm = document.querySelector("[data-checkout-form]");
    const checkoutButton = document.querySelector("[data-checkout-button]");
    const cartStatus = document.querySelector("[data-cart-status]");
    const cartCountBadges = document.querySelectorAll("[data-cart-count]");
    let cart = [];
    let saveError = false;

    try {
        const savedCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
        if (Array.isArray(savedCart)) {
            cart = savedCart.filter(item =>
                item &&
                typeof item.name === "string" &&
                item.name.trim() &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0
            );
        }
    } catch (error) {
        console.warn("Saved cart could not be loaded.", error);
    }

    function saveCart() {
        try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
            saveError = false;
        } catch (error) {
            saveError = true;
            console.error("Cart changes could not be saved to this browser.", error);
        }
    }

    function renderCart() {
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

        cartCountBadges.forEach(badge => {
            badge.textContent = String(totalItems);
            const cartButton = badge.closest(".cart-trigger");
            if (cartButton) {
                cartButton.setAttribute("aria-label", `Open cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`);
            }
        });

        if (!cartItems) return;

        cartItems.replaceChildren();

        if (cart.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "cart-empty";
            emptyMessage.textContent = "Your cart is empty. Add a favourite from our menu to get started.";
            cartItems.append(emptyMessage);
        } else {
            cart.forEach(item => {
                const row = document.createElement("article");
                row.className = "cart-line";

                const details = document.createElement("div");
                details.className = "cart-line-details";

                const name = document.createElement("h3");
                name.textContent = item.name;

                const price = document.createElement("span");
                price.className = "cart-line-price";
                price.textContent = "Price confirmed on WhatsApp";
                details.append(name, price);

                const controls = document.createElement("div");
                controls.className = "cart-line-controls";
                controls.setAttribute("aria-label", `Quantity for ${item.name}`);

                const decrease = document.createElement("button");
                decrease.type = "button";
                decrease.dataset.cartAction = "decrease";
                decrease.dataset.cartItem = item.name;
                decrease.setAttribute("aria-label", `Decrease ${item.name} quantity`);
                decrease.textContent = "−";

                const quantity = document.createElement("span");
                quantity.textContent = String(item.quantity);

                const increase = document.createElement("button");
                increase.type = "button";
                increase.dataset.cartAction = "increase";
                increase.dataset.cartItem = item.name;
                increase.setAttribute("aria-label", `Increase ${item.name} quantity`);
                increase.textContent = "+";

                controls.append(decrease, quantity, increase);

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "cart-remove";
                remove.dataset.cartAction = "remove";
                remove.dataset.cartItem = item.name;
                remove.setAttribute("aria-label", `Remove ${item.name} from cart`);
                remove.textContent = "Remove";

                row.append(details, controls, remove);
                cartItems.append(row);
            });
        }

        if (checkoutButton) checkoutButton.disabled = cart.length === 0;
        if (cartStatus) {
            cartStatus.textContent = saveError ? "Your cart is available on this page but could not be saved for your next visit." : "";
        }
    }

    function openCart() {
        if (cartDrawer && !cartDrawer.open) cartDrawer.showModal();
    }

    document.querySelectorAll(".cart-trigger").forEach(button => {
        button.addEventListener("click", openCart);
    });

    document.querySelectorAll("[data-cart-close]").forEach(button => {
        button.addEventListener("click", () => cartDrawer?.close());
    });

    cartDrawer?.addEventListener("click", event => {
        if (event.target === cartDrawer) cartDrawer.close();
    });

    document.querySelectorAll("[data-add-to-cart]").forEach(button => {
        button.addEventListener("click", () => {
            const name = button.dataset.addToCart.trim();
            if (!name) return;

            const existingItem = cart.find(item => item.name === name);
            if (existingItem) {
                existingItem.quantity += 1;
            } else {
                cart.push({ name, quantity: 1 });
            }

            saveCart();
            renderCart();
            openCart();
        });
    });

    cartItems?.addEventListener("click", event => {
        const button = event.target.closest("[data-cart-action]");
        if (!button) return;

        const item = cart.find(entry => entry.name === button.dataset.cartItem);
        if (!item) return;

        if (button.dataset.cartAction === "increase") {
            item.quantity += 1;
        } else if (button.dataset.cartAction === "decrease") {
            item.quantity -= 1;
            if (item.quantity === 0) cart = cart.filter(entry => entry !== item);
        } else if (button.dataset.cartAction === "remove") {
            cart = cart.filter(entry => entry !== item);
        } else {
            return;
        }

        saveCart();
        renderCart();
    });

    checkoutForm?.addEventListener("submit", event => {
        event.preventDefault();
        if (cart.length === 0 || !checkoutForm.reportValidity()) return;

        const formData = new FormData(checkoutForm);
        const orderLines = cart.map(item => `• ${item.quantity} × ${item.name}`).join("\n");
        const message = [
            "Hello DineWithWealth Kitchen, I'd like to place this order:",
            "",
            orderLines,
            "",
            `Name: ${String(formData.get("name")).trim()}`,
            `Phone: ${String(formData.get("phone")).trim()}`,
            `Delivery address: ${String(formData.get("address")).trim()}`,
            "",
            "Please confirm item availability, each meal price, the delivery fee, and the final total before payment."
        ].join("\n");

        window.location.assign(`https://wa.me/${RESTAURANT_WHATSAPP}?text=${encodeURIComponent(message)}`);
    });

    renderCart();

    const hero = document.querySelector(".home-hero");
    const heroImage = document.querySelector(".hero-image");
    const heroImages = [...document.querySelectorAll("[data-hero-image]")];
    const heroDish = document.querySelector("[data-hero-dish]");
    const heroDots = [...document.querySelectorAll("[data-hero-slide]")];

    if (hero && heroImages.length && heroDish && heroDots.length === heroImages.length) {
        let currentSlide = heroImages.findIndex(image => image.classList.contains("is-active"));
        let slideTimer;
        let isHovering = false;
        let hasFocus = false;
        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

        function showSlide(index) {
            currentSlide = (index + heroImages.length) % heroImages.length;
            heroImages.forEach((image, imageIndex) => {
                image.classList.toggle("is-active", imageIndex === currentSlide);
            });
            heroDots.forEach((dot, dotIndex) => {
                const isActive = dotIndex === currentSlide;
                dot.classList.toggle("selected", isActive);
                dot.setAttribute("aria-pressed", String(isActive));
            });
            heroDish.textContent = heroDots[currentSlide].getAttribute("aria-label").replace("Show ", "");
            hero.setAttribute("aria-label", `${heroDish.textContent}, featured dish`);
            heroImage?.setAttribute("aria-label", heroDish.textContent);
        }

        function stopSlideTimer() {
            window.clearInterval(slideTimer);
        }

        function startSlideTimer() {
            stopSlideTimer();
            if (!prefersReducedMotion.matches && !document.hidden && !isHovering && !hasFocus) {
                slideTimer = window.setInterval(() => showSlide(currentSlide + 1), 5500);
            }
        }

        heroDots.forEach((dot, index) => {
            dot.addEventListener("click", () => {
                showSlide(index);
                startSlideTimer();
            });
        });

        hero.addEventListener("mouseenter", () => {
            isHovering = true;
            stopSlideTimer();
        });
        hero.addEventListener("mouseleave", () => {
            isHovering = false;
            startSlideTimer();
        });
        hero.addEventListener("focusin", () => {
            hasFocus = true;
            stopSlideTimer();
        });
        hero.addEventListener("focusout", event => {
            if (!hero.contains(event.relatedTarget)) {
                hasFocus = false;
                startSlideTimer();
            }
        });
        document.addEventListener("visibilitychange", startSlideTimer);
        if (typeof prefersReducedMotion.addEventListener === "function") {
            prefersReducedMotion.addEventListener("change", startSlideTimer);
        } else {
            prefersReducedMotion.addListener(startSlideTimer);
        }
        showSlide(Math.max(0, currentSlide));
        startSlideTimer();
    }

    document.querySelectorAll("[data-year]").forEach(element => {
        element.textContent = new Date().getFullYear();
    });
});
