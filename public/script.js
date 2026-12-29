/* =========================================================
   UBIGO - SCRIPT.JS FINAL
   Promo Uji Coba:
   14 - 16 September 2026

   Harga Normal:
   14 oz = Rp5.000
   18 oz = Rp10.000

   Harga Promo:
   14 oz = Rp4.000
   18 oz = Rp9.000
========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    /* =====================================================
       NAVBAR
    ===================================================== */

    const navbar = document.getElementById("navbar");
    const menuToggle = document.getElementById("menuToggle");
    const navMenu = document.getElementById("navMenu");

    window.addEventListener("scroll", function () {

        if (navbar) {

            if (window.scrollY > 20) {
                navbar.classList.add("scrolled");
            } else {
                navbar.classList.remove("scrolled");
            }

        }

    });


    /* =====================================================
       MOBILE MENU
    ===================================================== */

    if (menuToggle && navMenu) {

        menuToggle.addEventListener("click", function () {

            navMenu.classList.toggle("active");

            const icon = menuToggle.querySelector("i");

            if (icon) {

                if (navMenu.classList.contains("active")) {

                    icon.classList.remove("fa-bars");
                    icon.classList.add("fa-xmark");

                } else {

                    icon.classList.remove("fa-xmark");
                    icon.classList.add("fa-bars");

                }

            }

        });


        navMenu.querySelectorAll("a").forEach(function (link) {

            link.addEventListener("click", function () {

                navMenu.classList.remove("active");

                const icon = menuToggle.querySelector("i");

                if (icon) {

                    icon.classList.remove("fa-xmark");
                    icon.classList.add("fa-bars");

                }

            });

        });

    }


    /* =====================================================
       SMOOTH SCROLL
    ===================================================== */

    document.querySelectorAll('a[href^="#"]').forEach(function (link) {

        link.addEventListener("click", function (e) {

            const targetId = this.getAttribute("href");

            if (!targetId || targetId === "#") {
                return;
            }

            const target = document.querySelector(targetId);

            if (target) {

                e.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

            }

        });

    });


    /* =====================================================
       ACTIVE NAVBAR SAAT SCROLL
    ===================================================== */

    const sections = document.querySelectorAll("section[id]");
    const navLinks = document.querySelectorAll(".nav-link");

    function updateActiveNav() {

        let currentSection = "";

        sections.forEach(function (section) {

            const sectionTop =
                section.offsetTop - 150;

            const sectionHeight =
                section.offsetHeight;

            if (
                window.scrollY >= sectionTop &&
                window.scrollY < sectionTop + sectionHeight
            ) {

                currentSection =
                    section.getAttribute("id");

            }

        });


        navLinks.forEach(function (link) {

            link.classList.remove("active");

            const href =
                link.getAttribute("href");

            if (href === "#" + currentSection) {

                link.classList.add("active");

            }

        });

    }

    window.addEventListener(
        "scroll",
        updateActiveNav
    );

    updateActiveNav();


    /* =====================================================
       REVEAL ANIMATION
    ===================================================== */

    const revealElements = document.querySelectorAll(
        ".menu-card, .benefit-card, .about-content, .about-visual, .promo-box, .location-info, .map-box, .cta-box"
    );


    if ("IntersectionObserver" in window) {

        const revealObserver =
            new IntersectionObserver(
                function (entries) {

                    entries.forEach(function (entry) {

                        if (entry.isIntersecting) {

                            entry.target.classList.add("show");

                            revealObserver.unobserve(
                                entry.target
                            );

                        }

                    });

                },
                {
                    threshold: 0.12
                }
            );


        revealElements.forEach(function (element) {

            element.classList.add("reveal");

            revealObserver.observe(element);

        });

    } else {

        revealElements.forEach(function (element) {

            element.classList.add("show");

        });

    }


    /* =====================================================
       ORDER MODAL
    ===================================================== */

    const orderModal =
        document.getElementById("orderModal");

    const closeOrder =
        document.getElementById("closeOrder");

    const closeModal =
        document.getElementById("closeModal");

    const orderForm =
        document.getElementById("orderForm");


    function openOrderModal() {

        if (!orderModal) {
            return;
        }

        orderModal.classList.add("active");

        document.body.style.overflow = "hidden";

        updatePromoStatus();

        updatePrice();

    }


    function closeOrderModal() {

        if (!orderModal) {
            return;
        }

        orderModal.classList.remove("active");

        document.body.style.overflow = "";

    }


    /* =====================================================
       TOMBOL PESAN SEKARANG
    ===================================================== */

    document.querySelectorAll(".open-order").forEach(function (button) {

        button.addEventListener("click", function () {

            const product =
                this.dataset.product || "";

            setProduct(product);

            openOrderModal();

        });

    });


    /* =====================================================
       TOMBOL ORDER MENU
    ===================================================== */

    document.querySelectorAll(".order-product").forEach(function (button) {

        button.addEventListener("click", function () {

            const product =
                this.dataset.product || "";

            setProduct(product);

            openOrderModal();

        });

    });


    /* =====================================================
       SET PRODUK
    ===================================================== */

    function setProduct(product) {

        const menuSelect =
            document.getElementById("menuSelect");

        if (!menuSelect || !product) {
            return;
        }

        for (
            let i = 0;
            i < menuSelect.options.length;
            i++
        ) {

            const option =
                menuSelect.options[i];

            const optionValue =
                option.value.toLowerCase();

            const optionText =
                option.textContent.toLowerCase();

            const productText =
                product.toLowerCase();

            if (
                optionValue === productText ||
                optionText.includes(productText) ||
                productText.includes(optionValue)
            ) {

                menuSelect.selectedIndex = i;

                break;

            }

        }

    }


    /* =====================================================
       TOMBOL PROMO
    ===================================================== */

    document.querySelectorAll(".order-promo").forEach(function (button) {

        button.addEventListener("click", function () {

            if (!isPromoActive()) {

                alert(
                    "Promo Grand Opening sudah berakhir."
                );

                return;

            }

            openOrderModal();

            setTimeout(function () {

                if (
                    promoCheck &&
                    !promoCheck.disabled
                ) {

                    promoCheck.checked = true;

                    updatePrice();

                }

            }, 100);

        });

    });


    /* =====================================================
       TUTUP MODAL
    ===================================================== */

    if (closeOrder) {

        closeOrder.addEventListener(
            "click",
            closeOrderModal
        );

    }


    if (closeModal) {

        closeModal.addEventListener(
            "click",
            closeOrderModal
        );

    }


    if (orderModal) {

        orderModal.addEventListener(
            "click",
            function (e) {

                if (
                    e.target.classList.contains(
                        "order-modal-overlay"
                    ) ||
                    e.target === orderModal
                ) {

                    closeOrderModal();

                }

            }
        );

    }


    document.addEventListener(
        "keydown",
        function (e) {

            if (e.key === "Escape") {

                closeOrderModal();

            }

        }
    );


    /* =====================================================
       ELEMENT ORDER
    ===================================================== */

    const menuSelect =
        document.getElementById("menuSelect");

    const sizeSelect =
        document.getElementById("sizeSelect");

    const promoCheck =
        document.getElementById("promoCheck");

    const quantityInput =
        document.getElementById("quantity");

    const increaseQty =
        document.getElementById("increaseQty");

    const decreaseQty =
        document.getElementById("decreaseQty");

    const unitPrice =
        document.getElementById("unitPrice");

    const totalPrice =
        document.getElementById("totalPrice");

    const qrisBox =
        document.getElementById("qrisBox");

    const orderNote =
        document.getElementById("orderNote");

    const paymentInputs =
        document.querySelectorAll(
            'input[name="payment"]'
        );


    /* =====================================================
       PROMO GRAND OPENING
       
       AKTIF:
       14 SEPTEMBER
       15 SEPTEMBER
       16 SEPTEMBER

       BERAKHIR:
       17 SEPTEMBER 00:00
    ===================================================== */

    const promoStart =
        new Date(
            "2026-09-16 T00:00:00"
        );

    const promoEnd =
        new Date(
            "2026-09-18 T00:00:00"
        );


    /* =====================================================
       CEK PROMO AKTIF
    ===================================================== */

    function isPromoActive() {

        const now = new Date();

        return (
            now >= promoStart &&
            now < promoEnd
        );

    }


    /* =====================================================
       UPDATE STATUS PROMO
    ===================================================== */

    function updatePromoStatus() {

        const promoActive =
            isPromoActive();


        /* ---------------------------------------------
           Checkbox Promo
        --------------------------------------------- */

        if (promoCheck) {

            let promoContainer =
                promoCheck.closest(
                    ".promo-check"
                );


            if (!promoContainer) {

                promoContainer =
                    promoCheck.parentElement;

            }


            if (promoContainer) {

                if (promoActive) {

                    promoContainer.style.display =
                        "";

                    promoCheck.disabled =
                        false;

                } else {

                    promoContainer.style.display =
                        "none";

                    promoCheck.checked =
                        false;

                    promoCheck.disabled =
                        true;

                }

            }

        }


        /* ---------------------------------------------
           Semua elemen dengan class promo-only
        --------------------------------------------- */

        document
            .querySelectorAll(".promo-only")
            .forEach(function (element) {

                if (promoActive) {

                    element.style.display =
                        "";

                } else {

                    element.style.display =
                        "none";

                }

            });


        /* ---------------------------------------------
           Elemen dengan data-promo-only
        --------------------------------------------- */

        document
            .querySelectorAll("[data-promo-only]")
            .forEach(function (element) {

                if (promoActive) {

                    element.style.display =
                        "";

                } else {

                    element.style.display =
                        "none";

                }

            });

    }


    /* =====================================================
       MENDAPATKAN TEKS UKURAN CUP
    ===================================================== */

    function getSizeText() {

        if (!sizeSelect) {
            return "";
        }

        const option =
            sizeSelect.options[
                sizeSelect.selectedIndex
            ];

        if (!option) {
            return "";
        }

        return (
            option.textContent ||
            option.value ||
            ""
        ).toLowerCase();

    }


    /* =====================================================
       HARGA NORMAL
    ===================================================== */

    function getNormalPrice() {

        const size =
            getSizeText();


        /* ---------------------------------------------
           CUP KECIL 14 OZ
        --------------------------------------------- */

        if (
            size.includes("14") ||
            size.includes("kecil") ||
            size.includes("small")
        ) {

            return 5000;

        }


        /* ---------------------------------------------
           CUP BESAR 18 OZ
        --------------------------------------------- */

        if (
            size.includes("18") ||
            size.includes("besar") ||
            size.includes("large")
        ) {

            return 10000;

        }


        return 0;

    }


    /* =====================================================
       HARGA PROMO
    ===================================================== */

    function getPromoPrice() {

        const size =
            getSizeText();


        /* ---------------------------------------------
           CUP KECIL 14 OZ
        --------------------------------------------- */

        if (
            size.includes("14") ||
            size.includes("kecil") ||
            size.includes("small")
        ) {

            return 4000;

        }


        /* ---------------------------------------------
           CUP BESAR 18 OZ
        --------------------------------------------- */

        if (
            size.includes("18") ||
            size.includes("besar") ||
            size.includes("large")
        ) {

            return 9000;

        }


        return 0;

    }


    /* =====================================================
       FORMAT RUPIAH
    ===================================================== */

    function formatRupiah(number) {

        return (
            "Rp " +
            Number(number).toLocaleString(
                "id-ID"
            )
        );

    }


    /* =====================================================
       UPDATE HARGA DAN TOTAL
    ===================================================== */

    function updatePrice() {

        updatePromoStatus();


        const promoActive =
            isPromoActive();


        let price =
            getNormalPrice();


        /* ---------------------------------------------
           Jika promo aktif dan dicentang
        --------------------------------------------- */

        if (
            promoActive &&
            promoCheck &&
            promoCheck.checked
        ) {

            price =
                getPromoPrice();

        }


        /* ---------------------------------------------
           Jika harga belum ditemukan
        --------------------------------------------- */

        if (!price) {

            if (unitPrice) {

                unitPrice.textContent =
                    "Pilih ukuran";

            }

            if (totalPrice) {

                totalPrice.textContent =
                    "Rp 0";

            }

            return;

        }


        /* ---------------------------------------------
           Tampilkan harga satuan
        --------------------------------------------- */

        if (unitPrice) {

            unitPrice.textContent =
                formatRupiah(price);

        }


        /* ---------------------------------------------
           Ambil jumlah
        --------------------------------------------- */

        let quantity = 1;


        if (quantityInput) {

            quantity =
                parseInt(
                    quantityInput.value
                ) || 1;


            if (quantity < 1) {

                quantity = 1;

                quantityInput.value = 1;

            }

        }


        /* ---------------------------------------------
           HITUNG TOTAL
        --------------------------------------------- */

        const total =
            price * quantity;


        /* ---------------------------------------------
           TAMPILKAN TOTAL
        --------------------------------------------- */

        if (totalPrice) {

            totalPrice.textContent =
                formatRupiah(total);

        }

    }


    /* =====================================================
       PERUBAHAN MENU
    ===================================================== */

    if (menuSelect) {

        menuSelect.addEventListener(
            "change",
            updatePrice
        );

    }


    /* =====================================================
       PERUBAHAN UKURAN
    ===================================================== */

    if (sizeSelect) {

        sizeSelect.addEventListener(
            "change",
            updatePrice
        );

    }


    /* =====================================================
       CHECKBOX PROMO
    ===================================================== */

    if (promoCheck) {

        promoCheck.addEventListener(
            "change",
            updatePrice
        );

    }


    /* =====================================================
       TAMBAH JUMLAH
    ===================================================== */

    if (increaseQty) {

        increaseQty.addEventListener(
            "click",
            function () {

                let quantity =
                    parseInt(
                        quantityInput.value
                    ) || 1;


                quantity++;


                quantityInput.value =
                    quantity;


                updatePrice();

            }
        );

    }


    /* =====================================================
       KURANGI JUMLAH
    ===================================================== */

    if (decreaseQty) {

        decreaseQty.addEventListener(
            "click",
            function () {

                let quantity =
                    parseInt(
                        quantityInput.value
                    ) || 1;


                if (quantity > 1) {

                    quantity--;

                }


                quantityInput.value =
                    quantity;


                updatePrice();

            }
        );

    }


    /* =====================================================
       INPUT JUMLAH MANUAL
    ===================================================== */

    if (quantityInput) {

        quantityInput.addEventListener(
            "input",
            function () {

                let quantity =
                    parseInt(
                        this.value
                    ) || 1;


                if (quantity < 1) {

                    quantity = 1;

                }


                this.value =
                    quantity;


                updatePrice();

            }
        );

    }


    /* =====================================================
       PEMBAYARAN
    ===================================================== */

    paymentInputs.forEach(function (input) {

        input.addEventListener(
            "change",
            function () {


                /* -----------------------------------------
                   Hapus active semua
                ----------------------------------------- */

                document
                    .querySelectorAll(
                        ".payment-option"
                    )
                    .forEach(function (option) {

                        option.classList.remove(
                            "active"
                        );

                    });


                /* -----------------------------------------
                   Tambahkan active
                ----------------------------------------- */

                const parent =
                    this.closest(
                        ".payment-option"
                    );


                if (parent) {

                    parent.classList.add(
                        "active"
                    );

                }


                /* -----------------------------------------
                   QRIS
                ----------------------------------------- */

                if (qrisBox) {

                    if (
                        this.value
                            .toLowerCase()
                            .includes("qris")
                    ) {

                        qrisBox.style.display =
                            "block";

                    } else {

                        qrisBox.style.display =
                            "none";

                    }

                }

            }
        );

    });


    /* =====================================================
       SUBMIT ORDER
    ===================================================== */

    if (orderForm) {

        orderForm.addEventListener(
            "submit",
            function (e) {

                e.preventDefault();


                /* -----------------------------------------
                   DATA PELANGGAN
                ----------------------------------------- */

                const customerName =
                    document
                        .getElementById(
                            "customerName"
                        )
                        ?.value
                        .trim() || "";


                const customerPhone =
                    document
                        .getElementById(
                            "customerPhone"
                        )
                        ?.value
                        .trim() || "";


                /* -----------------------------------------
                   DATA PESANAN
                ----------------------------------------- */

                const product =
                    menuSelect?.value || "";


                const size =
                    sizeSelect?.value || "";


                const quantity =
                    parseInt(
                        quantityInput?.value
                    ) || 1;


                /* -----------------------------------------
                   PROMO
                ----------------------------------------- */

                const promoActive =
                    isPromoActive();


                const usingPromo =
                    promoActive &&
                    promoCheck &&
                    promoCheck.checked;


                /* -----------------------------------------
                   HARGA
                ----------------------------------------- */

                const price =
                    usingPromo
                        ? getPromoPrice()
                        : getNormalPrice();


                /* -----------------------------------------
                   TOTAL
                ----------------------------------------- */

                const total =
                    price * quantity;


                /* -----------------------------------------
                   PEMBAYARAN
                ----------------------------------------- */

                const payment =
                    document.querySelector(
                        'input[name="payment"]:checked'
                    )?.value || "";


                /* -----------------------------------------
                   CATATAN
                ----------------------------------------- */

                const note =
                    orderNote?.value.trim() || "";


                /* =================================================
                   VALIDASI
                ================================================= */

                if (!customerName) {

                    alert(
                        "Silakan isi nama terlebih dahulu."
                    );

                    document
                        .getElementById(
                            "customerName"
                        )
                        ?.focus();

                    return;

                }


                if (!customerPhone) {

                    alert(
                        "Silakan isi nomor WhatsApp terlebih dahulu."
                    );

                    document
                        .getElementById(
                            "customerPhone"
                        )
                        ?.focus();

                    return;

                }


                if (!product) {

                    alert(
                        "Silakan pilih menu terlebih dahulu."
                    );

                    menuSelect?.focus();

                    return;

                }


                if (!size) {

                    alert(
                        "Silakan pilih ukuran cup terlebih dahulu."
                    );

                    sizeSelect?.focus();

                    return;

                }


                if (!price) {

                    alert(
                        "Harga belum tersedia. Silakan pilih ukuran cup."
                    );

                    sizeSelect?.focus();

                    return;

                }


                if (!payment) {

                    alert(
                        "Silakan pilih metode pembayaran."
                    );

                    return;

                }


                /* =================================================
                   STATUS PROMO
                ================================================= */

                const promoText =
                    usingPromo
                        ? "Ya - Grand Opening"
                        : "Tidak";


                /* =================================================
                   PESAN WHATSAPP
                ================================================= */

                let message =
`Halo UBIGO 👋

Saya ingin melakukan pemesanan.

👤 Nama: ${customerName}
📱 No. WhatsApp: ${customerPhone}

🥤 Menu: ${product}
📏 Ukuran: ${size}
🔢 Jumlah: ${quantity} cup

💰 Harga Satuan: ${formatRupiah(price)}
🎉 Promo Grand Opening: ${promoText}

💵 Total Pembayaran: ${formatRupiah(total)}

💳 Pembayaran: ${payment}`;


                if (note) {

                    message +=
`

📝 Catatan:
${note}`;

                }


                message +=
`

Terima kasih 🙏
UBIGO - Segarnya Ubi dalam Setiap Tegukan`;


                /* =================================================
                   NOMOR WHATSAPP UBIGO
                ================================================= */

                const whatsappNumber =
                    "628895019900";


                const whatsappURL =
                    "https://wa.me/" +
                    whatsappNumber +
                    "?text=" +
                    encodeURIComponent(
                        message
                    );


                window.open(
                    whatsappURL,
                    "_blank"
                );

            }
        );

    }


    /* =====================================================
       STATUS AWAL
    ===================================================== */

    updatePromoStatus();

    updatePrice();


    /* =====================================================
       CEK PROMO SETIAP 1 MENIT
    ===================================================== */

    setInterval(
        function () {

            updatePromoStatus();

            updatePrice();

        },
        60000
    );


});