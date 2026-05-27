// BrightSpot - Interactive Motion Website

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', () => {
  // Initialize GSAP ScrollTrigger
  gsap.registerPlugin(ScrollTrigger);
  
  // Loader Animation
  const loader = document.getElementById('loader');
  setTimeout(() => {
    loader.classList.add('hidden');
    document.body.style.overflow = 'auto';
  }, 2500);
  
  // Prevent scrolling during loader
  document.body.style.overflow = 'hidden';
  
  // Navbar scroll effect
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 100) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  });
  
  // Mobile menu toggle
  const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
  const navLinks = document.querySelector('.nav-links');
  
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('active');
      mobileMenuBtn.classList.toggle('active');
    });
  }
  
  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
        // Close mobile menu if open
        navLinks.classList.remove('active');
        mobileMenuBtn?.classList.remove('active');
      }
    });
  });
  
  // Background Canvas Animation
  initBackgroundCanvas();
  
  // GSAP Animations for sections
  initSectionAnimations();
  
  // Service cards hover effects
  initServiceCards();
  
  // Pricing cards animation
  initPricingCards();
  
  // Author services stagger animation
  initAuthorServices();
  
  // Contact form handling
  initContactForm();
  
  // Glitch text effect on hover
  initGlitchEffect();
});

// Background Canvas with floating particles
function initBackgroundCanvas() {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  
  let width, height;
  let particles = [];
  
  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  
  class Particle {
    constructor() {
      this.reset();
    }
    
    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.3;
      this.speedY = (Math.random() - 0.5) * 0.3;
      this.opacity = Math.random() * 0.5 + 0.2;
      this.hue = Math.random() > 0.5 ? 25 : 45; // Orange or yellow
    }
    
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      
      if (this.x < 0 || this.x > width || this.y < 0 || this.y > height) {
        this.reset();
      }
    }
    
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hue}, 100%, 60%, ${this.opacity})`;
      ctx.fill();
    }
  }
  
  function init() {
    resize();
    particles = [];
    for (let i = 0; i < 80; i++) {
      particles.push(new Particle());
    }
  }
  
  function animate() {
    ctx.clearRect(0, 0, width, height);
    
    particles.forEach(particle => {
      particle.update();
      particle.draw();
    });
    
    // Draw connections between nearby particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 100) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(255, 107, 53, ${0.1 * (1 - distance / 100)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
    
    requestAnimationFrame(animate);
  }
  
  window.addEventListener('resize', resize);
  init();
  animate();
}

// GSAP Section Animations
function initSectionAnimations() {
  // Services section
  gsap.utils.toArray('.service-card').forEach((card, index) => {
    gsap.from(card, {
      scrollTrigger: {
        trigger: card,
        start: 'top 85%',
        toggleActions: 'play none none none'
      },
      y: 60,
      opacity: 0,
      duration: 0.8,
      delay: index * 0.15,
      ease: 'power3.out'
    });
  });
  
  // Pricing cards
  gsap.utils.toArray('.pricing-card').forEach((card, index) => {
    gsap.from(card, {
      scrollTrigger: {
        trigger: card,
        start: 'top 85%',
        toggleActions: 'play none none none'
      },
      y: 60,
      opacity: 0,
      duration: 0.8,
      delay: index * 0.1,
      ease: 'power3.out'
    });
  });
  
  // Section headers
  gsap.utils.toArray('.section-header').forEach(header => {
    gsap.from(header.querySelectorAll('.eyebrow, .section-title, .section-description'), {
      scrollTrigger: {
        trigger: header,
        start: 'top 80%',
        toggleActions: 'play none none none'
      },
      y: 40,
      opacity: 0,
      duration: 0.8,
      stagger: 0.15,
      ease: 'power3.out'
    });
  });
  
  // Authors section
  gsap.from('.authors-content', {
    scrollTrigger: {
      trigger: '.authors-section',
      start: 'top 75%',
      toggleActions: 'play none none none'
    },
    x: -50,
    opacity: 0,
    duration: 1,
    ease: 'power3.out'
  });
  
  gsap.from('.book-showcase', {
    scrollTrigger: {
      trigger: '.authors-visual',
      start: 'top 75%',
      toggleActions: 'play none none none'
    },
    x: 50,
    opacity: 0,
    rotationY: 45,
    duration: 1.2,
    ease: 'power3.out'
  });
  
  // Contact section
  gsap.from('.contact-info', {
    scrollTrigger: {
      trigger: '.contact',
      start: 'top 75%',
      toggleActions: 'play none none none'
    },
    x: -40,
    opacity: 0,
    duration: 0.8,
    ease: 'power3.out'
  });
  
  gsap.from('.contact-form-wrapper', {
    scrollTrigger: {
      trigger: '.contact',
      start: 'top 75%',
      toggleActions: 'play none none none'
    },
    x: 40,
    opacity: 0,
    duration: 0.8,
    delay: 0.2,
    ease: 'power3.out'
  });
}

// Service Cards Interaction
function initServiceCards() {
  const cards = document.querySelectorAll('.service-card');
  
  cards.forEach(card => {
    card.addEventListener('mouseenter', () => {
      gsap.to(card.querySelector('.card-glow'), {
        opacity: 1,
        scale: 1.2,
        duration: 0.5,
        ease: 'power2.out'
      });
    });
    
    card.addEventListener('mouseleave', () => {
      gsap.to(card.querySelector('.card-glow'), {
        opacity: 0,
        scale: 1,
        duration: 0.5,
        ease: 'power2.out'
      });
    });
  });
}

// Pricing Cards Animation
function initPricingCards() {
  const cards = document.querySelectorAll('.pricing-card');
  
  cards.forEach(card => {
    card.addEventListener('mouseenter', () => {
      gsap.to(card, {
        y: -10,
        duration: 0.3,
        ease: 'power2.out'
      });
    });
    
    card.addEventListener('mouseleave', () => {
      gsap.to(card, {
        y: 0,
        duration: 0.3,
        ease: 'power2.out'
      });
    });
  });
}

// Author Services Stagger Animation
function initAuthorServices() {
  const services = document.querySelectorAll('.author-service');
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
      if (entry.isIntersecting) {
        gsap.to(entry.target, {
          opacity: 1,
          x: 0,
          duration: 0.6,
          delay: index * 0.1,
          ease: 'power3.out'
        });
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  
  services.forEach(service => {
    service.style.transform = 'translateX(-20px)';
    observer.observe(service);
  });
}

// Contact Form Handling
function initContactForm() {
  const form = document.getElementById('contact-form');
  
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const formData = new FormData(form);
      const data = Object.fromEntries(formData);
      
      // Get button and add loading state
      const button = form.querySelector('button[type="submit"]');
      const originalText = button.innerHTML;
      button.innerHTML = '<span>Sending...</span>';
      button.disabled = true;
      
      // Simulate form submission (replace with actual API call)
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Show success message
      button.innerHTML = '<span>Message Sent!</span>';
      button.style.background = 'linear-gradient(135deg, #10B981 0%, #059669 100%)';
      
      // Reset form
      form.reset();
      
      // Reset button after delay
      setTimeout(() => {
        button.innerHTML = originalText;
        button.disabled = false;
        button.style.background = '';
      }, 3000);
      
      // Log form data (for demo purposes)
      console.log('Form submitted:', data);
    });
  }
}

// Glitch Text Effect on Hover
function initGlitchEffect() {
  const glitchElements = document.querySelectorAll('.glitch-text');
  
  glitchElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
      el.style.animation = 'none';
      el.offsetHeight; // Trigger reflow
      el.style.animation = '';
    });
  });
}

// Parallax effect for hero orb
window.addEventListener('scroll', () => {
  const scrolled = window.pageYOffset;
  const heroOrb = document.querySelector('.hero-orb-container');
  
  if (heroOrb && scrolled < window.innerHeight) {
    gsap.to(heroOrb, {
      y: scrolled * 0.3,
      duration: 0.5,
      ease: 'power2.out'
    });
  }
});

// Add active state to nav links based on scroll position
window.addEventListener('scroll', () => {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  
  let current = '';
  
  sections.forEach(section => {
    const sectionTop = section.offsetTop - 200;
    const sectionHeight = section.offsetHeight;
    
    if (window.pageYOffset >= sectionTop && window.pageYOffset < sectionTop + sectionHeight) {
      current = section.getAttribute('id');
    }
  });
  
  navLinks.forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === `#${current}`) {
      link.classList.add('active');
    }
  });
});

// Cursor trail effect (subtle)
document.addEventListener('mousemove', (e) => {
  const cursor = document.createElement('div');
  cursor.style.position = 'fixed';
  cursor.style.left = e.clientX + 'px';
  cursor.style.top = e.clientY + 'px';
  cursor.style.width = '10px';
  cursor.style.height = '10px';
  cursor.style.borderRadius = '50%';
  cursor.style.background = 'radial-gradient(circle, rgba(255,107,53,0.6) 0%, transparent 70%)';
  cursor.style.pointerEvents = 'none';
  cursor.style.zIndex = '9999';
  cursor.style.transition = 'all 0.5s ease';
  document.body.appendChild(cursor);
  
  setTimeout(() => {
    cursor.style.opacity = '0';
    cursor.style.transform = 'scale(2)';
  }, 10);
  
  setTimeout(() => {
    cursor.remove();
  }, 500);
});

console.log('BrightSpot website initialized successfully! 🚀');
