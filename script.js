
document.addEventListener("DOMContentLoaded", function () {
    "use strict";

    /* =========================================
       1. HELPER FUNCTIONS
    ========================================= */

    const $ = (selector) => document.querySelector(selector);

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function getBrowserInfo() {
        const ua = navigator.userAgent;

        if (ua.includes("Edg/")) return "Microsoft Edge";
        if (ua.includes("Chrome/")) return "Google Chrome";
        if (ua.includes("Firefox/")) return "Mozilla Firefox";
        if (ua.includes("Safari/")) return "Safari";

        return "مرورگر ناشناخته";
    }

    function getDeviceInfo() {
        const ua = navigator.userAgent;

        if (/Android/i.test(ua)) return "Android";
        if (/iPhone|iPad|iPod/i.test(ua)) return "Apple iOS";
        if (/Windows/i.test(ua)) return "Windows";
        if (/Macintosh|Mac OS/i.test(ua)) return "macOS";
        if (/Linux/i.test(ua)) return "Linux";

        return "دستگاه ناشناخته";
    }

    /* =========================================
       2. LIVE CLOCK AND DATE
    ========================================= */

    function updateClock() {
        const now = new Date();

        setText(
            "live-clock",
            now.toLocaleTimeString("fa-IR")
        );

        setText(
            "live-date",
            now.toLocaleDateString("fa-IR", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
            })
        );
    }

    updateClock();
    setInterval(updateClock, 1000);

    /* =========================================
       3. DEVICE AND BROWSER INFORMATION
    ========================================= */

    const deviceInfo = getDeviceInfo();
    const browserInfo = getBrowserInfo();

    setText("dashboard-device", deviceInfo);
    setText("feature-live-device", deviceInfo);
    setText("browser-info", browserInfo);

    setText(
        "browser-language",
        navigator.language || "نامشخص"
    );

    setText(
        "feature-live-language",
        navigator.language || "نامشخص"
    );

    setText(
        "screen-resolution",
        `${screen.width} × ${screen.height}`
    );

    /* =========================================
       4. INTERNET CONNECTION
    ========================================= */

    function updateNetwork() {
        const online = navigator.onLine;
        const status = online ? "متصل" : "قطع";

        setText("network-status", status);
        setText("feature-live-network", status);
        setText("site-status", status);

        const connection =
            navigator.connection ||
            navigator.mozConnection ||
            navigator.webkitConnection;

        const connectionType = connection
            ? (
                connection.effectiveType ||
                connection.type ||
                "نامشخص"
            )
            : "پشتیبانی نمی‌شود";

        setText("connection-type", connectionType);
        setText("feature-live-connection", connectionType);
    }

    updateNetwork();

    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);

    const browserConnection =
        navigator.connection ||
        navigator.mozConnection ||
        navigator.webkitConnection;

    if (
        browserConnection &&
        typeof browserConnection.addEventListener === "function"
    ) {
        browserConnection.addEventListener(
            "change",
            updateNetwork
        );
    }

    /* =========================================
       5. PAGE LOAD TIME
    ========================================= */

    window.addEventListener("load", function () {
        const loadTime = Math.round(performance.now());
        const result = loadTime + " ms";

        setText("page-load-time", result);
        setText("feature-live-load", result);
    });

    /* =========================================
       6. PUBLIC IP ADDRESS
    ========================================= */

    async function getPublicIP() {
        try {
            const response = await fetch(
                "https://api.ipify.org?format=json"
            );

            if (!response.ok) {
                throw new Error("IP request failed");
            }

            const data = await response.json();

            setText(
                "public-ip",
                data.ip || "در دسترس نیست"
            );

        } catch (error) {
            setText("public-ip", "در دسترس نیست");
        }
    }

    if (document.getElementById("public-ip")) {
        getPublicIP();
    }

    /* =========================================
       7. MOBILE NAVIGATION
    ========================================= */

    const menuToggle = $(".menu-toggle");
    const navLinks = $(".nav-links");

    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", function () {
            const isOpen =
                navLinks.classList.toggle("active");

            menuToggle.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        });

        navLinks.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", function () {
                navLinks.classList.remove("active");

                menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );
            });
        });

        document.addEventListener("click", function (event) {
            if (
                !navLinks.contains(event.target) &&
                !menuToggle.contains(event.target)
            ) {
                navLinks.classList.remove("active");

                menuToggle.setAttribute(
                    "aria-expanded",
                    "false"
                );
            }
        });
    }

    /* =========================================
       8. WEATHER ELEMENTS
    ========================================= */

    const weatherCard = $("#weather-card");
    const weatherPanel = $("#weather-panel");

    const weatherOpen = $("#weather-open");
    const weatherRefresh = $("#weather-refresh");

    const weatherTemperature = $("#weather-temperature");
    const weatherDescription = $("#weather-description");
    const weatherLocation = $("#weather-location");
    const weatherIcon = $("#weather-icon");

    let lastCoordinates = null;
    let weatherRequestInProgress = false;

    const weatherConditions = {
        0: {
            description: "آسمان صاف",
            icon: "☀️"
        },
        1: {
            description: "عمدتاً صاف",
            icon: "🌤️"
        },
        2: {
            description: "نیمه‌ابری",
            icon: "⛅"
        },
        3: {
            description: "ابری",
            icon: "☁️"
        },
        45: {
            description: "مه‌آلود",
            icon: "🌫️"
        },
        48: {
            description: "مه یخ‌زده",
            icon: "🌫️"
        },
        51: {
            description: "نم‌نم باران",
            icon: "🌦️"
        },
        53: {
            description: "باران ملایم",
            icon: "🌧️"
        },
        55: {
            description: "باران نسبتاً شدید",
            icon: "🌧️"
        },
        61: {
            description: "بارندگی خفیف",
            icon: "🌦️"
        },
        63: {
            description: "بارندگی متوسط",
            icon: "🌧️"
        },
        65: {
            description: "بارندگی شدید",
            icon: "🌧️"
        },
        71: {
            description: "بارش برف خفیف",
            icon: "🌨️"
        },
        73: {
            description: "بارش برف",
            icon: "❄️"
        },
        75: {
            description: "بارش برف شدید",
            icon: "❄️"
        },
        77: {
            description: "دانه‌های برف",
            icon: "❄️"
        },
        80: {
            description: "رگبار خفیف",
            icon: "🌦️"
        },
        81: {
            description: "رگبار باران",
            icon: "🌧️"
        },
        82: {
            description: "رگبار شدید",
            icon: "🌧️"
        },
        85: {
            description: "رگبار برف",
            icon: "🌨️"
        },
        86: {
            description: "رگبار برف شدید",
            icon: "❄️"
        },
        95: {
            description: "رعد و برق",
            icon: "⛈️"
        },
        96: {
            description: "طوفان همراه با تگرگ",
            icon: "⛈️"
        },
        99: {
            description: "طوفان شدید",
            icon: "⛈️"
        }
    };

    function getWeatherInfo(code) {
        return weatherConditions[code] || {
            description: "وضعیت نامشخص",
            icon: "🌍"
        };
    }

    /* =========================================
       9. LOCATION NAME
    ========================================= */

    async function getLocationName(latitude, longitude) {
        try {
            const url =
                `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=fa&format=json`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Location request failed");
            }

            const data = await response.json();

            if (data.results && data.results.length > 0) {
                const place = data.results[0];

                return (
                    place.name ||
                    place.admin1 ||
                    "منطقه شما"
                );
            }

            return "منطقه شما";

        } catch (error) {
            return "موقعیت فعلی";
        }
    }

    /* =========================================
       10. FIVE-DAY FORECAST
    ========================================= */

    function renderForecast(daily) {
        const container = $("#weather-forecast");

        if (!container || !daily || !daily.time) {
            return;
        }

        container.innerHTML = "";

        daily.time.forEach((date, index) => {
            const weather = getWeatherInfo(
                daily.weather_code[index]
            );

            const maxTemp =
                daily.temperature_2m_max[index];

            const minTemp =
                daily.temperature_2m_min[index];

            const dateText = new Date(date + "T12:00:00")
                .toLocaleDateString("fa-IR", {
                    weekday: "short",
                    day: "numeric",
                    month: "short"
                });

            const item = document.createElement("div");
            item.className = "forecast-item";

            const day = document.createElement("span");
            day.textContent = dateText;

            const icon = document.createElement("span");
            icon.textContent = weather.icon;

            const description = document.createElement("span");
            description.textContent = weather.description;

            const temperature =
                document.createElement("strong");

            temperature.textContent =
                `${Math.round(maxTemp)}° / ${Math.round(minTemp)}°`;

            item.append(
                day,
                icon,
                description,
                temperature
            );

            container.appendChild(item);
        });
    }

    /* =========================================
       11. WEATHER DETAILS
    ========================================= */

    function renderWeatherDetails(current, daily) {
        setText(
            "weather-humidity",
            current.relative_humidity_2m + "%"
        );

        setText(
            "weather-wind",
            current.wind_speed_10m + " km/h"
        );

        setText(
            "weather-feels",
            Math.round(current.apparent_temperature) + "°C"
        );

        const rainProbability =
            daily &&
            daily.precipitation_probability_max &&
            daily.precipitation_probability_max[0] !== undefined
                ? daily.precipitation_probability_max[0] + "%"
                : "نامشخص";

        setText("weather-rain", rainProbability);

        setText(
            "weather-uv",
            daily &&
            daily.uv_index_max &&
            daily.uv_index_max[0] !== undefined
                ? daily.uv_index_max[0]
                : "نامشخص"
        );

        setText(
            "weather-detail-temp",
            Math.round(current.temperature_2m) + "°C"
        );
    }

    /* =========================================
       12. LOAD WEATHER DATA
    ========================================= */

    async function loadWeather(latitude, longitude) {
        if (weatherRequestInProgress) return;

        weatherRequestInProgress = true;

        setText(
            "weather-card-status",
            "در حال دریافت اطلاعات..."
        );

        setText(
            "weather-detail-status",
            "در حال دریافت اطلاعات..."
        );

        try {
            const url =
                `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
                `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m` +
                `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
                `&timezone=auto&forecast_days=5`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Weather API error");
            }

            const data = await response.json();

            if (!data.current || !data.daily) {
                throw new Error("Weather data unavailable");
            }

            const current = data.current;
            const daily = data.daily;

            const weather = getWeatherInfo(
                current.weather_code
            );

            if (weatherTemperature) {
                weatherTemperature.textContent =
                    Math.round(current.temperature_2m) + "°C";
            }

            if (weatherDescription) {
                weatherDescription.textContent =
                    weather.description;
            }

            if (weatherIcon) {
                weatherIcon.textContent = weather.icon;
            }

            setText(
                "weather-card-status",
                "اطلاعات آب‌وهوا به‌روز شد"
            );

            setText(
                "weather-detail-status",
                "اطلاعات پیش‌بینی دریافت شد"
            );

            renderWeatherDetails(current, daily);
            renderForecast(daily);

            const locationName = await getLocationName(
                latitude,
                longitude
            );

            if (weatherLocation) {
                weatherLocation.textContent = locationName;
            }

        } catch (error) {
            console.error("Weather error:", error);

            setText(
                "weather-card-status",
                "دریافت اطلاعات ناموفق بود"
            );

            setText(
                "weather-detail-status",
                "اتصال به سرویس آب‌وهوا برقرار نشد"
            );

        } finally {
            weatherRequestInProgress = false;
        }
    }

    /* =========================================
       13. REQUEST LOCATION
    ========================================= */

    function requestWeatherLocation() {
        if (!navigator.geolocation) {
            setText(
                "weather-card-status",
                "موقعیت مکانی پشتیبانی نمی‌شود"
            );

            setText(
                "weather-detail-status",
                "مرورگر شما از موقعیت مکانی پشتیبانی نمی‌کند"
            );

            return;
        }

        setText(
            "weather-card-status",
            "در انتظار اجازه موقعیت مکانی..."
        );

        navigator.geolocation.getCurrentPosition(
            function (position) {
                const latitude =
                    position.coords.latitude;

                const longitude =
                    position.coords.longitude;

                lastCoordinates = {
                    latitude,
                    longitude
                };

                loadWeather(latitude, longitude);
            },

            function (error) {
                let message =
                    "دسترسی به موقعیت مکانی ممکن نشد";

                if (error.code === 1) {
                    message = "اجازه موقعیت مکانی داده نشد";
                } else if (error.code === 2) {
                    message = "موقعیت مکانی در دسترس نیست";
                } else if (error.code === 3) {
                    message = "زمان دریافت موقعیت تمام شد";
                }

                setText("weather-card-status", message);
                setText("weather-detail-status", message);
            },

            {
                enableHighAccuracy: true,
                timeout: 20000,
                maximumAge: 0
            }
        );
    }

    if (weatherCard) {
        requestWeatherLocation();
    }

    /* =========================================
       14. WEATHER PANEL INTERACTION
    ========================================= */

    function toggleWeatherPanel() {
        if (!weatherPanel) return;

        const isOpen =
            weatherPanel.classList.toggle("active");

        if (weatherCard) {
            weatherCard.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        }
    }

    if (weatherCard && weatherPanel) {
        if (weatherOpen) {
            weatherOpen.addEventListener("click", function (event) {
                event.stopPropagation();
                toggleWeatherPanel();
            });
        }
    }

    if (weatherRefresh) {
        weatherRefresh.addEventListener("click", function (event) {
            event.stopPropagation();

            if (lastCoordinates) {
                loadWeather(
                    lastCoordinates.latitude,
                    lastCoordinates.longitude
                );
            } else {
                requestWeatherLocation();
            }
        });
    }

    /* =========================================
       15. 3D CARD TILT EFFECT
    ========================================= */

    const tiltCards = document.querySelectorAll(
        ".dashboard-card, .monitor-item, .features-grid .card, .features-page-grid .card"
    );

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!reduceMotion) {
        tiltCards.forEach(card => {
            card.addEventListener("pointermove", function (event) {
                if (event.pointerType === "touch") return;

                const rect = card.getBoundingClientRect();

                const x = event.clientX - rect.left;
                const y = event.clientY - rect.top;

                const centerX = rect.width / 2;
                const centerY = rect.height / 2;

                const rotateX = (centerY - y) / 18;
                const rotateY = (x - centerX) / 18;

                // CSS owns the transform; JavaScript only supplies tilt angles.
                // This prevents the hover stylesheet from overriding the live pointer effect.
                card.style.setProperty("--sd-tilt-y", `${rotateX}deg`);
                card.style.setProperty("--sd-tilt-x", `${rotateY}deg`);
                card.style.setProperty("--sd-card-x", `${(x / rect.width) * 100}%`);
                card.style.setProperty("--sd-card-y", `${(y / rect.height) * 100}%`);
            });

            card.addEventListener("pointerleave", function () {
                card.style.removeProperty("--sd-tilt-x");
                card.style.removeProperty("--sd-tilt-y");
                card.style.removeProperty("--sd-card-x");
                card.style.removeProperty("--sd-card-y");
            });
        });
    }

    /* =========================================
       16. HERO PARALLAX
    ========================================= */

    const heroVisual = $(".hero-visual");

    if (heroVisual && !reduceMotion) {
        document.addEventListener("mousemove", function (event) {
            if (window.innerWidth < 768) return;

            const x =
                (event.clientX / window.innerWidth - 0.5) * 12;

            const y =
                (event.clientY / window.innerHeight - 0.5) * 12;

            heroVisual.style.transform =
                `translate3d(${x}px, ${y}px, 0)`;
        });
    }

    /* =========================================
       17. SCROLL REVEAL ANIMATION
    ========================================= */

    const revealElements = document.querySelectorAll(
        ".section-heading, .section-title, .dashboard-card, .monitor-item, .features-grid .card, .features-page-grid .card, .info-box, .feature-detail"
    );

    if (
        "IntersectionObserver" in window &&
        !reduceMotion
    ) {
        const revealObserver = new IntersectionObserver(
            function (entries, observer) {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        revealElements.forEach(element => {
            element.classList.add("reveal");
            revealObserver.observe(element);
        });

    } else {
        revealElements.forEach(element => {
            element.classList.add("visible");
        });
    }

    /* =========================================
       18. BACK TO TOP BUTTON
    ========================================= */

    if (!document.getElementById("back-to-top")) {
        const backToTop =
            document.createElement("button");

        backToTop.id = "back-to-top";
        backToTop.type = "button";
        backToTop.textContent = "↑";

        backToTop.setAttribute(
            "aria-label",
            "بازگشت به بالا"
        );

        backToTop.style.cssText = `
            position: fixed;
            bottom: 25px;
            right: 25px;
            width: 45px;
            height: 45px;
            border-radius: 50%;
            border: 1px solid rgba(0,225,255,.5);
            background: rgba(0,20,50,.8);
            color: white;
            font-size: 25px;
            cursor: pointer;
            z-index: 999;
            display: none;
            backdrop-filter: blur(10px);
            box-shadow: 0 0 15px rgba(0,225,255,.3);
        `;

        document.body.appendChild(backToTop);

        window.addEventListener("scroll", function () {
            backToTop.style.display =
                window.scrollY > 350 ? "block" : "none";
        });

        backToTop.addEventListener("click", function () {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    }

    /* =========================================
       19. ACTIVE NAVIGATION LINK
    ========================================= */

    const currentPage =
        location.pathname.split("/").pop() || "index.html";

    document.querySelectorAll(".nav-links a").forEach(link => {
        const linkPage = link.getAttribute("href");

        if (linkPage === currentPage) {
            link.classList.add("active");
        } else {
            link.classList.remove("active");
        }
    });




    /* =========================================
       SanaDemo 3.3 — animated starfield canvas
    ========================================= */
    (function initSanaStarfield() {
        const field = document.querySelector(".sd-particle-field");
        if (!field || field.querySelector("canvas.sd-starfield-canvas")) return;

        const canvas = document.createElement("canvas");
        canvas.className = "sd-starfield-canvas";
        canvas.setAttribute("aria-hidden", "true");
        field.prepend(canvas);
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
        let width = 0, height = 0, dpr = 1, frame = 0;
        let stars = [];
        const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
        const rand = (min, max) => min + Math.random() * (max - min);

        function resize() {
            const rect = field.getBoundingClientRect();
            width = Math.max(1, rect.width);
            height = Math.max(1, rect.height);
            dpr = Math.min(window.devicePixelRatio || 1, coarsePointer ? 1.35 : 1.7);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            canvas.style.width = width + "px";
            canvas.style.height = height + "px";
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = Math.min(coarsePointer ? 68 : 128, Math.max(38, Math.floor(width * height / 10500)));
            stars = Array.from({ length: count }, () => ({
                x: rand(0, width), y: rand(0, height),
                z: rand(.35, 1.35), r: rand(.45, 1.65),
                vx: rand(-.12, .12), vy: rand(-.20, -.035),
                phase: rand(0, Math.PI * 2), hue: Math.random() > .78 ? 270 : (Math.random() > .5 ? 185 : 205)
            }));
        }

        function draw(time) {
            ctx.clearRect(0, 0, width, height);
            pointer.x += (pointer.tx - pointer.x) * .035;
            pointer.y += (pointer.ty - pointer.y) * .035;

            // Soft luminous nebulae, kept subtle behind page content.
            const glow = (x, y, radius, color) => {
                const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
                g.addColorStop(0, color);
                g.addColorStop(1, "rgba(0,0,0,0)");
                ctx.fillStyle = g;
                ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
            };
            glow(width * (.18 + pointer.x * .025), height * .28, Math.min(width, height) * .42, "rgba(0,170,255,.075)");
            glow(width * (.82 + pointer.x * .02), height * .42, Math.min(width, height) * .38, "rgba(150,65,255,.075)");
            glow(width * .53, height * .92, Math.min(width, height) * .32, "rgba(0,255,190,.045)");

            for (let i = 0; i < stars.length; i++) {
                const a = stars[i];
                if (!reduceMotion) {
                    a.x += a.vx * a.z;
                    a.y += a.vy * a.z;
                    if (a.y < -8) { a.y = height + 8; a.x = rand(0, width); }
                    if (a.x < -8) a.x = width + 8;
                    if (a.x > width + 8) a.x = -8;
                }
                const px = a.x + pointer.x * 13 * a.z;
                const py = a.y + pointer.y * 10 * a.z;
                const twinkle = reduceMotion ? .72 : (.55 + .45 * Math.sin(time * .0014 + a.phase));
                const alpha = twinkle * (.35 + .5 * a.z);
                ctx.beginPath();
                ctx.fillStyle = "hsla(" + a.hue + ",100%,85%," + alpha + ")";
                ctx.arc(px, py, a.r * a.z, 0, Math.PI * 2);
                ctx.fill();

                if (a.z > .95) {
                    ctx.beginPath();
                    ctx.fillStyle = "rgba(120,225,255," + (alpha * .12) + ")";
                    ctx.arc(px, py, a.r * 4.5, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Connect nearby stars for a restrained digital-constellation effect.
                for (let k = i + 1; k < stars.length; k++) {
                    const b = stars[k];
                    const dx = px - (b.x + pointer.x * 13 * b.z);
                    const dy = py - (b.y + pointer.y * 10 * b.z);
                    const dist2 = dx * dx + dy * dy;
                    const max = coarsePointer ? 92 : 118;
                    if (dist2 < max * max) {
                        const opacity = (1 - Math.sqrt(dist2) / max) * .13 * Math.min(a.z, b.z);
                        ctx.strokeStyle = "rgba(94,205,255," + opacity + ")";
                        ctx.lineWidth = .65;
                        ctx.beginPath();
                        ctx.moveTo(px, py);
                        ctx.lineTo(b.x + pointer.x * 13 * b.z, b.y + pointer.y * 10 * b.z);
                        ctx.stroke();
                    }
                }
            }

            if (!reduceMotion) frame = window.requestAnimationFrame(draw);
        }

        field.addEventListener("pointermove", function (event) {
            if (coarsePointer) return;
            const rect = field.getBoundingClientRect();
            pointer.tx = ((event.clientX - rect.left) / rect.width - .5) * 2;
            pointer.ty = ((event.clientY - rect.top) / rect.height - .5) * 2;
        }, { passive: true });
        field.addEventListener("pointerleave", function () {
            pointer.tx = 0; pointer.ty = 0;
        }, { passive: true });

        resize();
        if (reduceMotion) draw(0);
        else frame = window.requestAnimationFrame(draw);
        window.addEventListener("resize", resize, { passive: true });
        document.addEventListener("visibilitychange", function () {
            if (document.hidden && frame) {
                cancelAnimationFrame(frame);
                frame = 0;
            } else if (!document.hidden && !reduceMotion && !frame) {
                frame = window.requestAnimationFrame(draw);
            }
        });
    })();

    /* =========================================
       20. LIVING BACKGROUND + SCROLL PROGRESS
    ========================================= */
    if (!document.querySelector(".sd-particle-field")) {
        const field = document.createElement("div");
        field.className = "sd-particle-field";
        field.setAttribute("aria-hidden", "true");
        const particleCount = window.matchMedia("(max-width: 767px)").matches ? 18 : 34;
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement("i");
            particle.className = "sd-particle";
            particle.style.setProperty("--px", (Math.random() * 100).toFixed(2) + "%");
            particle.style.setProperty("--py", (Math.random() * 100).toFixed(2) + "%");
            particle.style.setProperty("--ps", (2 + Math.random() * 3).toFixed(1) + "px");
            particle.style.setProperty("--pd", (9 + Math.random() * 12).toFixed(1) + "s");
            particle.style.setProperty("--delay", (-Math.random() * 18).toFixed(1) + "s");
            particle.style.setProperty("--drift", ((Math.random() - .5) * 90).toFixed(1) + "px");
            particle.style.setProperty("--po", (.25 + Math.random() * .55).toFixed(2));
            field.appendChild(particle);
        }
        document.body.prepend(field);
    }

    let scrollProgress = document.querySelector(".sd-scroll-progress");
    if (!scrollProgress) {
        scrollProgress = document.createElement("div");
        scrollProgress.className = "sd-scroll-progress";
        scrollProgress.setAttribute("aria-hidden", "true");
        scrollProgress.innerHTML = "<span></span>";
        document.body.appendChild(scrollProgress);
    }
    const progressBar = scrollProgress.querySelector("span");
    let scrollTicking = false;
    function updateScrollEffects() {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const percent = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
        if (progressBar) progressBar.style.width = Math.min(100, Math.max(0, percent)) + "%";
        const topButton = document.getElementById("back-to-top");
        if (topButton) topButton.classList.toggle("sd-visible", window.scrollY > 350);
        scrollTicking = false;
    }
    window.addEventListener("scroll", function () {
        if (!scrollTicking) {
            window.requestAnimationFrame(updateScrollEffects);
            scrollTicking = true;
        }
    }, { passive: true });
    updateScrollEffects();


    /* =========================================
       20. INTERACTIVE 3D GLOBE — DRAG / TOUCH / AUTO ROTATION
    ========================================= */
    const globeStage = document.getElementById("sd-globe-stage");
    const globe = document.getElementById("sd-globe");
    if (globeStage && globe && !globe.dataset.ready) {
        globe.dataset.ready = "true";
        let globeX = -13;
        let globeY = 0;
        let dragStartX = 0;
        let dragStartY = 0;
        let startRotX = globeX;
        let startRotY = globeY;
        let dragging = false;
        let lastMoveTime = 0;
        let velocityY = 0;
        const motionReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        function paintGlobe() {
            globe.style.transform = "rotateX(" + globeX + "deg) rotateY(" + globeY + "deg)";
        }
        paintGlobe();

        globeStage.addEventListener("pointerdown", function (event) {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            dragging = true;
            dragStartX = event.clientX;
            dragStartY = event.clientY;
            startRotX = globeX;
            startRotY = globeY;
            lastMoveTime = performance.now();
            velocityY = 0;
            globeStage.classList.add("is-dragging");
            globeStage.setPointerCapture(event.pointerId);
        });

        globeStage.addEventListener("pointermove", function (event) {
            if (!dragging) return;
            const now = performance.now();
            const elapsed = Math.max(1, now - lastMoveTime);
            const deltaX = event.clientX - dragStartX;
            const deltaY = event.clientY - dragStartY;
            globeY = startRotY + deltaX * .62;
            globeX = Math.max(-78, Math.min(78, startRotX - deltaY * .48));
            velocityY = (event.movementX || 0) * .018 / elapsed * 16;
            lastMoveTime = now;
            paintGlobe();
        });

        function stopGlobeDrag() {
            dragging = false;
            globeStage.classList.remove("is-dragging");
        }
        globeStage.addEventListener("pointerup", stopGlobeDrag);
        globeStage.addEventListener("pointercancel", stopGlobeDrag);
        globeStage.addEventListener("lostpointercapture", stopGlobeDrag);

        if (!motionReduced) {
            let previousFrame = 0;
            function animateGlobe(timestamp) {
                if (!previousFrame) previousFrame = timestamp;
                const delta = Math.min(40, timestamp - previousFrame);
                previousFrame = timestamp;
                if (!dragging) {
                    globeY += delta * .006 + velocityY;
                    velocityY *= .94;
                    paintGlobe();
                }
                window.requestAnimationFrame(animateGlobe);
            }
            window.requestAnimationFrame(animateGlobe);
        }

        globeStage.addEventListener("keydown", function (event) {
            const step = event.shiftKey ? 18 : 8;
            if (event.key === "ArrowLeft") globeY -= step;
            else if (event.key === "ArrowRight") globeY += step;
            else if (event.key === "ArrowUp") globeX = Math.max(-78, globeX - step);
            else if (event.key === "ArrowDown") globeX = Math.min(78, globeX + step);
            else return;
            event.preventDefault();
            paintGlobe();
        });
        globeStage.tabIndex = 0;
        globeStage.setAttribute("role", "application");
    }

    console.log(
        "SanaDemo Advanced System Loaded Successfully 🚀"
    );
});
