/**
 * CookedMains — Next-Level Motion & Depth Layer
 * Three.js (Ambient Hero Depth) + GSAP ScrollTrigger + Lenis Smooth Scroll
 * Strictly progressive, reduced-motion safe, and pauses WebGL when offscreen.
 */
(function () {
  'use strict';

  function initCookedMainsMotion() {
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const heroSection = document.getElementById('heroLandingSection');
    if (!heroSection || getComputedStyle(heroSection).display === 'none') return;

    // -----------------------------------------------------------------------
    // 1. LENIS SMOOTH SCROLL (Yields cleanly to modals & inner scrollables)
    // -----------------------------------------------------------------------
    let lenis = null;
    if (typeof window.Lenis === 'function') {
      try {
        lenis = new window.Lenis({
          duration: 1.05,
          easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
          smoothWheel: true,
          prevent: function (node) {
            return Boolean(node && node.closest && node.closest('[role="dialog"], .overflow-y-auto, [data-lenis-prevent]'));
          }
        });
        window.__cookedLenis = lenis;
      } catch (e) {}
    }

    // -----------------------------------------------------------------------
    // 2. GSAP + SCROLLTRIGGER CHOREOGRAPHY
    // -----------------------------------------------------------------------
    if (typeof window.gsap !== 'undefined') {
      const gsap = window.gsap;
      if (typeof window.ScrollTrigger !== 'undefined') {
        gsap.registerPlugin(window.ScrollTrigger);
      }

      if (lenis) {
        if (typeof window.ScrollTrigger !== 'undefined') {
          lenis.on('scroll', window.ScrollTrigger.update);
        }
        gsap.ticker.add(function (time) {
          lenis.raf(time * 1000);
        });
        gsap.ticker.lagSmoothing(0);
      }

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', function () {
        // Subtle Hero Entrance
        const pitchChildren = document.querySelectorAll('#heroLandingSection .cinematic-hero-pitch-col > *');
        if (pitchChildren.length) {
          gsap.from(pitchChildren, {
            opacity: 0,
            y: 12,
            duration: 0.45,
            stagger: 0.05,
            ease: 'power2.out',
            clearProps: 'transform,opacity'
          });
        }

        const deskCol = document.getElementById('cinematicDeskViewport');
        if (deskCol) {
          gsap.from(deskCol, {
            opacity: 0,
            y: 16,
            duration: 0.5,
            delay: 0.1,
            ease: 'power2.out',
            clearProps: 'transform,opacity'
          });
        }

        // Real Copy Showcase Reveal
        const beforeAfter = document.getElementById('beforeAfterShowcase');
        if (beforeAfter && typeof window.ScrollTrigger !== 'undefined') {
          gsap.from(beforeAfter, {
            opacity: 0,
            y: 18,
            duration: 0.5,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: beforeAfter,
              start: 'top 88%',
              once: true
            }
          });
        }

        // Bento Cards Stagger Reveal
        const bentoGrid = document.querySelector('#bentoFeatureSection > div:last-child');
        if (bentoGrid && bentoGrid.children.length && typeof window.ScrollTrigger !== 'undefined') {
          gsap.from(bentoGrid.children, {
            opacity: 0,
            y: 16,
            duration: 0.45,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: bentoGrid,
              start: 'top 88%',
              once: true
            }
          });
        }
      });
    } else if (lenis) {
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }

    // -----------------------------------------------------------------------
    // 3. THREE.JS AMBIENT PARTICLE DEPTH (Paused when hero is off-screen)
    // -----------------------------------------------------------------------
    const canvas = document.getElementById('heroThreeCanvas');
    if (canvas && typeof window.THREE !== 'undefined') {
      try {
        const THREE = window.THREE;
        const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
        camera.position.z = 18;

        const isMobile = window.innerWidth < 768;
        const count = isMobile ? 55 : 110;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        const amber = new THREE.Color('#f59e0b');
        const emerald = new THREE.Color('#10b981');
        const slate = new THREE.Color('#64748b');

        for (let i = 0; i < count; i++) {
          positions[i * 3] = (Math.random() - 0.5) * 32;
          positions[i * 3 + 1] = (Math.random() - 0.5) * 18;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 12;

          const c = i % 5 === 0 ? amber : (i % 7 === 0 ? emerald : slate);
          colors[i * 3] = c.r;
          colors[i * 3 + 1] = c.g;
          colors[i * 3 + 2] = c.b;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        // Soft circular sprite
        const spriteCanvas = document.createElement('canvas');
        spriteCanvas.width = 32;
        spriteCanvas.height = 32;
        const ctx = spriteCanvas.getContext('2d');
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.4, 'rgba(255,255,255,0.6)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        const spriteTex = new THREE.CanvasTexture(spriteCanvas);

        const material = new THREE.PointsMaterial({
          size: isMobile ? 0.32 : 0.28,
          map: spriteTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.7,
          depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        scene.add(points);

        function resizeCanvas() {
          const w = heroSection.clientWidth || window.innerWidth;
          const h = Math.min(heroSection.clientHeight || 620, 760);
          renderer.setSize(w, h, false);
          camera.aspect = w / Math.max(1, h);
          camera.updateProjectionMatrix();
        }
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas, { passive: true });

        let pointerX = 0;
        let pointerY = 0;
        if (!isMobile) {
          heroSection.addEventListener('pointermove', function (e) {
            const rect = heroSection.getBoundingClientRect();
            pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 1.4;
            pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.9;
          }, { passive: true });
        }

        let rafId = null;
        let isRunning = false;

        function tick() {
          if (!isRunning) return;
          points.rotation.y += 0.0008;
          points.rotation.x += 0.0003;
          camera.position.x += (pointerX - camera.position.x) * 0.03;
          camera.position.y += (-pointerY - camera.position.y) * 0.03;
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(tick);
        }

        function startRender() {
          if (isRunning || getComputedStyle(heroSection).display === 'none') return;
          isRunning = true;
          tick();
        }

        function stopRender() {
          isRunning = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        }

        // Pause WebGL automatically when hero scrolls offscreen or is hidden
        if ('IntersectionObserver' in window) {
          const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) startRender();
              else stopRender();
            });
          }, { threshold: 0.05 });
          io.observe(heroSection);
        } else {
          startRender();
        }
      } catch (e) {
        // Fail silently; ambient canvas is purely decorative
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCookedMainsMotion);
  } else {
    initCookedMainsMotion();
  }
})();
