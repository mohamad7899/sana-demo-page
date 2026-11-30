
<!DOCTYPE html>
<html lang="fa" dir="rtl">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#080b1c">

    <meta name="description"
          content="نمایش اطلاعات عمومی دستگاه و مرورگر در SanaDemo">

    <title>SanaDemo | اطلاعات دستگاه</title>

    <link rel="stylesheet" href="style.css">
    <script src="script.js" defer></script>

    <style>
        .device-information {
            max-width: 1200px;
            margin: 40px auto;
            padding: 20px;
        }

        .device-header {
            text-align: center;
            margin-bottom: 35px;
        }

        .device-header h1 {
            font-size: clamp(26px, 5vw, 42px);
            margin: 15px 0;
        }

        .device-header p {
            color: #b7c5df;
        }

        .device-group-title {
            margin: 35px 0 18px;
            color: #00e5ff;
            font-size: 21px;
        }

        .device-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 18px;
        }

        .device-item {
            padding: 22px;
            min-height: 120px;
            border: 1px solid rgba(0,229,255,.2);
            border-radius: 18px;
            background: rgba(15,25,55,.65);
            backdrop-filter: blur(12px);
            transition: .3s ease;
        }

        .device-item:hover {
            transform: translateY(-5px);
            border-color: #00e5ff;
            box-shadow: 0 0 22px rgba(0,229,255,.15);
        }

        .device-item .device-icon {
            font-size: 27px;
            margin-bottom: 12px;
        }

        .device-item h3 {
            font-size: 15px;
            color: #aabbd8;
            margin-bottom: 10px;
        }

        .device-item p {
            font-size: 17px;
            font-weight: bold;
            color: #ffffff;
            overflow-wrap: anywhere;
        }

        .device-note {
            margin-top: 30px;
            padding: 18px;
            border-radius: 14px;
            background: rgba(0,229,255,.07);
            color: #b7c5df;
            line-height: 2;
        }

        .device-back {
            display: inline-block;
            margin-top: 25px;
            padding: 12px 22px;
            border-radius: 12px;
            text-decoration: none;
            color: white;
            background: rgba(0,180,255,.18);
            border: 1px solid rgba(0,229,255,.4);
        }

        @media (max-width: 600px) {
            .device-information {
                padding: 12px;
            }

            .device-grid {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>

<body>

    <!-- Background -->
    <div class="background-effects">
        <div class="hero-orb orb-one"></div>
        <div class="hero-orb orb-two"></div>
        <div class="hero-orb orb-three"></div>
    </div>

    <!-- Navigation -->
    <header class="navbar">

        <div class="nav-content">

            <a href="index.html" class="logo">
                Sana<span>Demo</span>
            </a>

            <button class="menu-toggle"
                    id="menu-toggle"
                    aria-label="باز کردن منو"
                    aria-expanded="false">
                ☰
            </button>

            <nav class="nav-links" id="main-navigation">
                <a href="index.html">خانه</a>
                <a href="features.html">امکانات</a>
                <a href="about.html">درباره ما</a>
                <a href="contact.html">ارتباط</a>
            </nav>

        </div>

    </header>

    <main>

        <section class="device-information">

            <div class="device-header">

                <span>DEVICE INFORMATION</span>

                <h1>📱 دستگاه من</h1>

                <p>
                    نمای کلی اطلاعات عمومی دستگاه متصل به SanaDemo
                </p>

                <a href="index.html#dashboard" class="device-back">
                    ← بازگشت به داشبورد
                </a>

            </div>

            <!-- Device -->
            <h2 class="device-group-title">🖥️ مشخصات دستگاه</h2>

            <div class="device-grid">

                <div class="device-item">
                    <div class="device-icon">📱</div>
                    <h3>نوع دستگاه</h3>
                    <p id="device-type">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">💻</div>
                    <h3>سیستم‌عامل</h3>
                    <p id="device-os">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🔎</div>
                    <h3>مدل دستگاه</h3>
                    <p id="device-model">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🌐</div>
                    <h3>مرورگر</h3>
                    <p id="device-browser">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🧩</div>
                    <h3>پلتفرم مرورگر</h3>
                    <p id="device-platform">در حال بررسی...</p>
                </div>

            </div>

            <!-- Display -->
            <h2 class="device-group-title">🖥️ اطلاعات نمایشگر</h2>

            <div class="device-grid">

                <div class="device-item">
                    <div class="device-icon">📐</div>
                    <h3>وضوح نمایشگر</h3>
                    <p id="device-resolution">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🪟</div>
                    <h3>اندازه پنجره مرورگر</h3>
                    <p id="device-viewport">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🔍</div>
                    <h3>تراکم پیکسل</h3>
                    <p id="device-pixel-ratio">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🎨</div>
                    <h3>عمق رنگ</h3>
                    <p id="device-color-depth">در حال بررسی...</p>
                </div>

            </div>

            <!-- Hardware -->
            <h2 class="device-group-title">⚙️ اطلاعات سخت‌افزار</h2>

            <div class="device-grid">

                <div class="device-item">
                    <div class="device-icon">🧠</div>
                    <h3>هسته‌های پردازنده</h3>
                    <p id="device-cores">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">💾</div>
                    <h3>حافظه تقریبی دستگاه</h3>
                    <p id="device-memory">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">👆</div>
                    <h3>پشتیبانی از لمس</h3>
                    <p id="device-touch">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🔋</div>
                    <h3>وضعیت باتری</h3>
                    <p id="device-battery">در حال بررسی...</p>
                </div>

            </div>

            <!-- Network -->
            <h2 class="device-group-title">📡 اطلاعات شبکه</h2>

            <div class="device-grid">

                <div class="device-item">
                    <div class="device-icon">🌍</div>
                    <h3>وضعیت اینترنت</h3>
                    <p id="device-network">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">📶</div>
                    <h3>نوع اتصال</h3>
                    <p id="device-connection">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">⚡</div>
                    <h3>سرعت تخمینی شبکه</h3>
                    <p id="device-network-speed">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🌐</div>
                    <h3>IP عمومی</h3>
                    <p id="device-ip">در حال بررسی...</p>
                </div>

            </div>

            <!-- Browser -->
            <h2 class="device-group-title">🌐 اطلاعات مرورگر و منطقه</h2>

            <div class="device-grid">

                <div class="device-item">
                    <div class="device-icon">🗣️</div>
                    <h3>زبان مرورگر</h3>
                    <p id="device-language">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🕒</div>
                    <h3>منطقه زمانی</h3>
                    <p id="device-timezone">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">🍪</div>
                    <h3>وضعیت کوکی‌ها</h3>
                    <p id="device-cookies">در حال بررسی...</p>
                </div>

                <div class="device-item">
                    <div class="device-icon">⏱️</div>
                    <h3>زمان بارگذاری صفحه</h3>
                    <p id="device-load-time">در حال بررسی...</p>
                </div>

            </div>

            <div class="device-note">
                <strong>نکته درباره حریم خصوصی:</strong>
                اطلاعات این صفحه از قابلیت‌های مرورگر دریافت می‌شوند.
                برخی مشخصات ممکن است به دلایل امنیتی یا محدودیت مرورگر
                در دسترس نباشند. IP عمومی نیز از یک سرویس خارجی دریافت
                می‌شود و در این صفحه فقط برای نمایش به خود کاربر است.
            </div>

            <a href="index.html#dashboard" class="device-back">
                بازگشت به داشبورد
            </a>

        </section>

    </main>

    <!-- Footer -->
    <footer>

        <div class="footer-content">

            <a href="index.html" class="logo">
                Sana<span>Demo</span>
            </a>

            <p>Independent Smart Web Demo</p>

            <div class="footer-links">
                <a href="index.html">خانه</a>
                <a href="features.html">امکانات</a>
                <a href="about.html">درباره ما</a>
                <a href="contact.html">ارتباط</a>
            </div>

            <p class="copyright">
                © 2026 SanaDemo
            </p>

        </div>

    </footer>

    <!-- Device Information Script -->
    <script>
    document.addEventListener("DOMContentLoaded", function () {

        "use strict";

        function show(id, value) {

            const element = document.getElementById(id);

            if (element) {
                element.textContent =
                    value === undefined || value === null || value === ""
                    ? "در دسترس نیست"
                    : value;
            }

        }

        const ua = navigator.userAgent || "";

        // Browser
        let browser = "مرورگر ناشناخته";

        if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
        else if (/OPR\//i.test(ua)) browser = "Opera";
        else if (/Firefox\//i.test(ua)) browser = "Mozilla Firefox";
        else if (/Chrome\//i.test(ua)) browser = "Google Chrome";
        else if (/Safari\//i.test(ua)) browser = "Safari";

        show("device-browser", browser);

        // Operating System
        let os = "سیستم‌عامل ناشناخته";

        if (/Windows NT 10/i.test(ua)) os = "Windows 10 / 11";
        else if (/Windows/i.test(ua)) os = "Windows";
        else if (/Android/i.test(ua)) os = "Android";
        else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS / iPadOS";
        else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
        else if (/Linux/i.test(ua)) os = "Linux";

        show("device-os", os);

        // Device type
        let type = "رایانه";

        if (/iPad|Tablet/i.test(ua)) {
            type = "تبلت";
        } else if (/Mobile|Android|iPhone/i.test(ua)) {
            type = "موبایل";
        }

        show("device-type", type);

        // Model (best-effort only)
        let model = "مدل دقیق توسط مرورگر اعلام نشده";

        const androidModel = ua.match(/Android[^;]*;\s*([^;)]+)/i);

        if (androidModel && androidModel[1]) {
            model = androidModel[1].trim();
        } else if (/iPhone/i.test(ua)) {
            model = "Apple iPhone";
        } else if (/iPad/i.test(ua)) {
            model = "Apple iPad";
        }

        show("device-model", model);

        // Platform
        show(
            "device-platform",
            navigator.userAgentData?.platform ||
            navigator.platform ||
            "در دسترس نیست"
        );

        // Display
        show(
            "device-resolution",
            `${screen.width} × ${screen.height} پیکسل`
        );

        function updateViewport() {
            show(
                "device-viewport",
                `${window.innerWidth} × ${window.innerHeight} پیکسل`
            );
        }

        updateViewport();

        window.addEventListener("resize", updateViewport);

        show(
            "device-pixel-ratio",
            window.devicePixelRatio || "نامشخص"
        );

        show(
            "device-color-depth",
            screen.colorDepth + " بیت"
        );

        // Hardware
        show(
            "device-cores",
            navigator.hardwareConcurrency
                ? navigator.hardwareConcurrency + " هسته"
                : "در دسترس نیست"
        );

        show(
            "device-memory",
            navigator.deviceMemory
                ? "حدود " + navigator.deviceMemory + " گیگابایت"
                : "در دسترس نیست"
        );

        show(
            "device-touch",
            navigator.maxTouchPoints > 0
                ? "پشتیبانی می‌شود"
                : "تشخیص داده نشد"
        );

        // Network
        function updateNetwork() {

            show(
                "device-network",
                navigator.onLine ? "متصل" : "قطع"
            );

            const connection =
                navigator.connection ||
                navigator.mozConnection ||
                navigator.webkitConnection;

            show(
                "device-connection",
                connection?.effectiveType ||
                connection?.type ||
                "مرورگر اطلاعات اتصال را ارائه نمی‌کند"
            );

            show(
                "device-network-speed",
                connection?.downlink
                    ? connection.downlink + " مگابیت بر ثانیه (تخمینی)"
                    : "در دسترس نیست"
            );
        }

        updateNetwork();

        window.addEventListener("online", updateNetwork);
        window.addEventListener("offline", updateNetwork);

        if (navigator.connection) {
            navigator.connection.addEventListener(
                "change",
                updateNetwork
            );
        }

        // Browser information
        show(
            "device-language",
            navigator.language || "نامشخص"
        );

        show(
            "device-timezone",
            Intl.DateTimeFormat().resolvedOptions().timeZone ||
            "نامشخص"
        );

        show(
            "device-cookies",
            navigator.cookieEnabled
                ? "فعال"
                : "غیرفعال"
        );

        // Battery
        show("device-battery", "پشتیبانی نمی‌شود");

        if (navigator.getBattery) {

            navigator.getBattery()
                .then(function (battery) {

                    function updateBattery() {

                        const percentage =
                            Math.round(battery.level * 100);

                        const charging =
                            battery.charging
                                ? "در حال شارژ"
                                : "در حال استفاده";

                        show(
                            "device-battery",
                            percentage + "% - " + charging
                        );
                    }

                    updateBattery();

                    battery.addEventListener(
                        "levelchange",
                        updateBattery
                    );

                    battery.addEventListener(
                        "chargingchange",
                        updateBattery
                    );

                })
                .catch(function () {
                    show("device-battery", "در دسترس نیست");
                });

        }

        // Public IP
        show("device-ip", "در حال دریافت...");

        fetch("https://api.ipify.org?format=json")
            .then(function (response) {

                if (!response.ok) {
                    throw new Error("IP request failed");
                }

                return response.json();

            })
            .then(function (data) {

                show(
                    "device-ip",
                    data.ip || "در دسترس نیست"
                );

            })
            .catch(function () {

                show(
                    "device-ip",
                    "دریافت نشد"
                );

            });

        // Page loading time
        window.addEventListener("load", function () {

            show(
                "device-load-time",
                Math.round(performance.now()) + " میلی‌ثانیه"
            );

        });

        console.log(
            "SanaDemo Device Information Loaded Successfully"
        );

    });
    </script>

</body>
</html>
