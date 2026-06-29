// ============================================
// Kebab Barca — script.js
// Accordion + efek interaktif liquid glass
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  injectBackgroundBlobs();
  initAccordion();
  initGlassShine();
  initMenuCarousels();
});

/**
 * Menyisipkan elemen "blob" cahaya di belakang konten.
 * Blob ini yang menembus kaca (backdrop-filter) dan
 * memberi efek liquid glass yang hidup.
 */
function injectBackgroundBlobs() {
  if (document.querySelector(".bg-blob")) return;

  const blobClasses = ["b1", "b2", "b3"];
  blobClasses.forEach((cls) => {
    const blob = document.createElement("div");
    blob.className = `bg-blob ${cls}`;
    document.body.insertBefore(blob, document.body.firstChild);
  });
}

/**
 * Mengatur buka/tutup setiap panel accordion.
 * Tinggi dihitung otomatis (scrollHeight) supaya transisi
 * max-height tetap mulus walau konten panjangnya berbeda-beda.
 */
function initAccordion() {
  const accordions = document.querySelectorAll(".accordion");
  let resizeTimeout = null;

  accordions.forEach((accordion) => {
    const btn = accordion.querySelector(".btn");
    const content = accordion.querySelector(".content");

    if (!btn || !content) return;

    btn.setAttribute("aria-expanded", "false");

    btn.addEventListener("click", () => {
      const isActive = accordion.classList.contains("active");

      // Tutup semua accordion lain (mode satu-panel-terbuka).
      // Hapus blok ini jika ingin beberapa panel terbuka bersamaan.
      accordions.forEach((other) => {
        if (other !== accordion && other.classList.contains("active")) {
          closeAccordion(other);
        }
      });

      if (isActive) {
        closeAccordion(accordion);
      } else {
        openAccordion(accordion);
      }
    });
  });

  // Debounce resize/orientation change supaya recalculation tinggi
  // tidak dipanggil berulang kali saat layar di-resize atau diputar —
  // penting untuk performa di ponsel maupun saat browser desktop diubah ukurannya.
  const recalculateOpenPanels = () => {
    accordions.forEach((accordion) => {
      const content = accordion.querySelector(".content");
      if (accordion.classList.contains("active") && content) {
        content.style.maxHeight = content.scrollHeight + "px";
      }
    });
  };

  window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(recalculateOpenPanels, 120);
  });

  window.addEventListener("orientationchange", () => {
    setTimeout(recalculateOpenPanels, 200);
  });
}

function openAccordion(accordion) {
  const btn = accordion.querySelector(".btn");
  const content = accordion.querySelector(".content");

  accordion.classList.add("active");
  btn.setAttribute("aria-expanded", "true");
  content.style.maxHeight = content.scrollHeight + "px";

  // Carousel di dalam accordion punya lebar 0 selagi tersembunyi,
  // jadi posisi dot/scroll perlu dihitung ulang setelah panel terbuka.
  const carousel = content.querySelector("[data-carousel]");
  if (carousel && carousel._refreshCarousel) {
    requestAnimationFrame(() => carousel._refreshCarousel());
  }
}

function closeAccordion(accordion) {
  const btn = accordion.querySelector(".btn");
  const content = accordion.querySelector(".content");

  accordion.classList.remove("active");
  btn.setAttribute("aria-expanded", "false");
  content.style.maxHeight = "0px";

  // Hentikan autoplay carousel saat panelnya ditutup, supaya tidak
  // terus berjalan sia-sia di belakang saat tidak terlihat.
  const carousel = content.querySelector("[data-carousel]");
  if (carousel && carousel._stopCarousel) {
    carousel._stopCarousel();
  }
}

/**
 * Efek "shine" liquid glass: highlight cahaya lembut yang
 * mengikuti posisi kursor di atas kartu kaca (profile & accordion).
 * Memberi kesan permukaan kaca yang memantulkan cahaya secara dinamis.
 * Otomatis nonaktif jika pengguna mengaktifkan "reduced motion".
 */
function initGlassShine() {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (prefersReducedMotion) return;
  if (!window.matchMedia("(hover: hover)").matches) return; // skip di touch device
  if (window.matchMedia("(max-width: 480px)").matches) return; // skip di layar sempit, prioritaskan performa

  const glassPanels = document.querySelectorAll(".profile, .accordion");

  glassPanels.forEach((panel) => {
    panel.addEventListener("pointermove", (e) => {
      const rect = panel.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      panel.style.setProperty("--mx", `${x}%`);
      panel.style.setProperty("--my", `${y}%`);
      panel.style.backgroundImage = `radial-gradient(220px circle at ${x}% ${y}%, rgba(255,255,255,0.10), transparent 60%)`;
    });

    panel.addEventListener("pointerleave", () => {
      panel.style.backgroundImage = "";
    });
  });
}

/**
 * Carousel menu produk: bisa di-swipe (touch/trackpad), digeser
 * dengan tombol panah, atau lompat langsung lewat dot indicator.
 * Memakai native scroll-snap supaya gesture swipe terasa mulus
 * di HP tanpa perlu drag-handler manual yang rawan "patah".
 */
function initMenuCarousels() {
  const carousels = document.querySelectorAll("[data-carousel]");

  carousels.forEach((carousel) => {
    const track = carousel.querySelector("[data-track]");
    const prevBtn = carousel.querySelector("[data-prev]");
    const nextBtn = carousel.querySelector("[data-next]");
    const dotsWrap = carousel.querySelector("[data-dots]");
    if (!track) return;

    const slides = Array.from(track.children);
    if (slides.length === 0) return;

    const autoplayDelay = parseInt(carousel.dataset.autoplay, 10) || 0;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Buat dot indicator sesuai jumlah slide
    const dots = slides.map((_, i) => {
      const dot = document.createElement("button");
      dot.className = "dot";
      dot.type = "button";
      dot.setAttribute("aria-label", `Lihat menu ${i + 1}`);
      dot.addEventListener("click", () => {
        goToSlide(i);
        restartAutoplay();
      });
      dotsWrap.appendChild(dot);
      return dot;
    });

    let currentIndex = 0;
    let scrollTimeout = null;
    let autoplayTimer = null;
    let isPointerDown = false;

    function getSlideStep() {
      // Jarak antar slide = lebar slide pertama + gap flex (dibaca dari getBoundingClientRect)
      if (slides.length < 2) return slides[0].getBoundingClientRect().width;
      return (
        slides[1].getBoundingClientRect().left -
        slides[0].getBoundingClientRect().left
      );
    }

    function updateActiveState(index) {
      currentIndex = ((index % slides.length) + slides.length) % slides.length;
      dots.forEach((dot, i) => dot.classList.toggle("active", i === currentIndex));
      // Loop tanpa henti: tombol panah selalu aktif, tidak ada ujung mati
      if (prevBtn) prevBtn.disabled = false;
      if (nextBtn) nextBtn.disabled = false;
    }

    function goToSlide(index) {
      // Bungkus index secara melingkar (loop) — dari slide terakhir
      // lanjut ke slide pertama, dan sebaliknya.
      const wrapped = ((index % slides.length) + slides.length) % slides.length;
      const target = slides[wrapped];

      track.scrollTo({
        left: target.offsetLeft - track.offsetLeft,
        behavior: "smooth",
      });

      updateActiveState(wrapped);
    }

    function startAutoplay() {
      if (!autoplayDelay || prefersReducedMotion || slides.length < 2) return;
      stopAutoplay();
      autoplayTimer = setInterval(() => {
        goToSlide(currentIndex + 1);
      }, autoplayDelay);
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    function restartAutoplay() {
      stopAutoplay();
      startAutoplay();
    }

    // Deteksi slide aktif saat user swipe manual (scroll native)
    track.addEventListener("scroll", () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        const step = getSlideStep() || 1;
        const nearestIndex = Math.round(track.scrollLeft / step);
        updateActiveState(nearestIndex);
      }, 80);
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        goToSlide(currentIndex - 1);
        restartAutoplay();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        goToSlide(currentIndex + 1);
        restartAutoplay();
      });
    }

    // Dukungan keyboard saat carousel difokus (panah kiri/kanan)
    carousel.setAttribute("tabindex", "0");
    carousel.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        goToSlide(currentIndex + 1);
        restartAutoplay();
      }
      if (e.key === "ArrowLeft") {
        goToSlide(currentIndex - 1);
        restartAutoplay();
      }
    });

    // Pause autoplay saat user sedang berinteraksi (hover, sentuh, swipe),
    // lalu lanjutkan lagi otomatis setelah interaksi selesai.
    carousel.addEventListener("pointerenter", stopAutoplay);
    carousel.addEventListener("pointerleave", () => {
      if (!isPointerDown) startAutoplay();
    });
    track.addEventListener("pointerdown", () => {
      isPointerDown = true;
      stopAutoplay();
    });
    window.addEventListener("pointerup", () => {
      if (isPointerDown) {
        isPointerDown = false;
        startAutoplay();
      }
    });

    // Pause saat tab/halaman tidak terlihat, supaya tidak menumpuk
    // pergantian slide di belakang saat user pindah tab.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopAutoplay();
      else startAutoplay();
    });

    // Expose refresh/stop function supaya accordion bisa memanggilnya
    // saat panel dibuka/ditutup (lebar carousel = 0 selagi tersembunyi,
    // dan autoplay sebaiknya berhenti saat panel tidak terlihat).
    carousel._refreshCarousel = () => {
      updateActiveState(currentIndex);
      restartAutoplay();
    };
    carousel._stopCarousel = stopAutoplay;

    updateActiveState(0);
    // Autoplay baru benar-benar dimulai saat panel accordion dibuka
    // (lihat openAccordion -> _refreshCarousel), bukan langsung di sini,
    // supaya tidak berjalan sia-sia selagi panel masih tertutup.
  });
}